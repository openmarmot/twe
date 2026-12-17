/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : command group leader. on a slow think he claims squads near him,
 * keeps a plan for the fight he is trying to win, and pulls those squads
 * back when that fight is lost. his own men still follow him.
 */

import * as random from "../ts_compat/random.js";
import { copy } from "../ts_compat/copy.js";
import * as math_2d from "../engine/math_2d.js";
import { TacticalOrder } from "../engine/tactical_order.js";
import { VehicleOrder } from "../engine/vehicle_order.js";

// import built in modules

// import custom packages

// the command group starts walking once it is farther than this from its hold
export const HOLD_DISTANCE = 400;

// a squad leader within this distance of the field commander can be commanded.
// the squad's position is the squad leader's position.
export const CONTROL_DISTANCE = 10000;

// reach when a man in the command squad carries a radio, or the commander
// is in a vehicle that has one
export const RADIO_CONTROL_DISTANCE = 20000;

// seconds before the same squad can be given another attack order
export const RETASK_SECONDS = 60;

// watch a fight this long before it can be called lost
export const SETTLE_SECONDS = 45;

// do not march back into an area given up until this long has passed
export const ABANDON_SECONDS = 180;

// enemy count at or above this multiple of the friendly count is a loss
export const LOST_OUTNUMBER = 2;

// maximum new attack orders a commander writes in one think cycle
export const MAX_ORDERS_PER_THINK = 3;

// minimum controlled squads before holding one back as a reserve
export const RESERVE_MIN_CONTROLLED = 4;

const HAS_OWN = Object.prototype.hasOwnProperty;

// dict.get. A stored 0 / false / "" / null is a real value, not a miss.
function mapping_get(obj: any, key: any, default_value: any = null): any {
    if (obj != null && HAS_OWN.call(obj, key)) {
        return obj[key];
    }
    return default_value;
}

// Map.get with the same stored-falsy rule. Object keys stay object identity.
function map_get(map: Map<any, any>, key: any, default_value: any = null): any {
    if (map.has(key)) {
        return map.get(key);
    }
    return default_value;
}

// `count or 0`. Numbers stay numbers, including NaN (truthy) and 0.
// null, false, "", and empty containers become 0.
function count_or_zero(value: any): any {
    const kind = typeof value;
    if (kind === "number") {
        return value !== 0 ? value : 0;
    }
    if (kind === "boolean") {
        return value ? value : 0;
    }
    if (kind === "string") {
        return value.length !== 0 ? value : 0;
    }
    if (value == null) {
        return 0;
    }
    if (Array.isArray(value)) {
        return value.length !== 0 ? value : 0;
    }
    if (value instanceof Map || value instanceof Set) {
        return value.size !== 0 ? value : 0;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
        for (const key in value) {
            if (HAS_OWN.call(value, key)) {
                return value;
            }
        }
        return 0;
    }
    return value;
}

// Lists are falsy when empty. Plain dicts are falsy when they have no keys.
// Class instances stay truthy. Used where a value may be a target list.
function is_truthy(value: any): boolean {
    const kind = typeof value;
    if (kind === "boolean") {
        return value;
    }
    if (kind === "number") {
        return value !== 0;
    }
    if (kind === "string") {
        return value.length !== 0;
    }
    if (value == null) {
        return false;
    }
    if (Array.isArray(value)) {
        return value.length !== 0;
    }
    if (value instanceof Map || value instanceof Set) {
        return value.size !== 0;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
        for (const key in value) {
            if (HAS_OWN.call(value, key)) {
                return true;
            }
        }
        return false;
    }
    return true;
}

// Python list membership. Arrays of coordinates compare element by element.
function contains(container: any, key: any): boolean {
    if (typeof container === "string") {
        return container.indexOf(String(key)) !== -1;
    }
    if (Array.isArray(container)) {
        for (let i = 0; i < container.length; i++) {
            if (same_value(container[i], key)) {
                return true;
            }
        }
        return false;
    }
    if (container instanceof Map || container instanceof Set) {
        return container.has(key);
    }
    return HAS_OWN.call(container, key);
}

function same_value(a: any, b: any): boolean {
    if (a === b) {
        return true;
    }
    if (typeof a === "boolean" || typeof b === "boolean") {
        const an = a === true ? 1 : a === false ? 0 : a;
        const bn = b === true ? 1 : b === false ? 0 : b;
        if (typeof an === "number" && typeof bn === "number") {
            return an === bn;
        }
        return false;
    }
    if (typeof a === "number" && typeof b === "number") {
        return a === b;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length !== b.length) {
            return false;
        }
        for (let i = 0; i < a.length; i++) {
            if (!same_value(a[i], b[i])) {
                return false;
            }
        }
        return true;
    }
    return false;
}

// First matching element, compared the same way as `contains`. Throws if absent.
function list_remove_first(arr: any[], item: any): void {
    for (let i = 0; i < arr.length; i++) {
        if (same_value(arr[i], item)) {
            arr.splice(i, 1);
            return;
        }
    }
    throw new Error("list.remove(x): x not in list");
}

// Element comparison for sort keys. Equal keys tie-break by original index.
function compare_key(a: any, b: any): number {
    if (Array.isArray(a) && Array.isArray(b)) {
        const n = a.length < b.length ? a.length : b.length;
        for (let i = 0; i < n; i++) {
            const c = compare_key(a[i], b[i]);
            if (c !== 0) {
                return c;
            }
        }
        return a.length - b.length;
    }
    const an = a === true ? 1 : a === false ? 0 : a;
    const bn = b === true ? 1 : b === false ? 0 : b;
    if (an < bn) {
        return -1;
    }
    if (an > bn) {
        return 1;
    }
    return 0;
}

// In-place sort. The key function runs once per item. Ties keep earlier items.
function sort_stable(items: any[], key_fn: (item: any) => any): void {
    const n = items.length;
    const keys = new Array(n);
    const order = new Array(n);
    for (let i = 0; i < n; i++) {
        keys[i] = key_fn(items[i]);
        order[i] = i;
    }
    order.sort((i: number, j: number) => {
        const c = compare_key(keys[i], keys[j]);
        if (c !== 0) {
            return c;
        }
        return i - j;
    });
    const sorted = new Array(n);
    for (let i = 0; i < n; i++) {
        sorted[i] = items[order[i]];
    }
    for (let i = 0; i < n; i++) {
        items[i] = sorted[i];
    }
}

export class AIHumanCommand {
    owner: any;

    constructor(owner: any) {
        this.owner = owner;
    }

    abandon_area(area: any) {
        // remember that this fight was given up, and drop it as the objective
        const plan = this.plan();
        plan.abandoned.set(area, this.owner.world.world_seconds);
        plan.watched.delete(area);
        if (plan.objective === area) {
            plan.objective = null;
        }
    }

    announce_order(leader: any, spoken: any, net_line: any) {
        // the leader says the order, and this side hears it across the map
        if (this.owner.world.player !== null) {
            leader.ai.speak(spoken);
        }
        this.send_order_net(net_line);
    }

    area_is_ours(area: any) {
        // true when our faction holds the area and nobody is fighting for it
        const faction = this.owner.ai.squad.faction;
        if (area.faction !== faction) {
            return false;
        }
        if (is_truthy(area.is_contested)) {
            return false;
        }
        return true;
    }

    area_on_cooldown(area: any) {
        // true when this area was given up too recently to attack again
        const plan = this.plan();
        const started = map_get(plan.abandoned, area, null);
        if (started === null) {
            return false;
        }
        const tactical = this.owner.ai.squad.faction_tactical;
        const enemy = count_or_zero(tactical.get_area_enemy_count(area));
        // the enemy left. it can be tried again
        if (area.is_contested === false && enemy <= 0) {
            plan.abandoned.delete(area);
            return false;
        }
        const elapsed = this.owner.world.world_seconds - started;
        if (elapsed >= ABANDON_SECONDS) {
            plan.abandoned.delete(area);
            return false;
        }
        return true;
    }

    choose_hold() {
        // stand the command group on the same rear area squads fall back to
        const fallback = mapping_get(this.plan(), "fallback", null);
        const task_mem = mapping_get(this.owner.ai.memory, "task_command", null);
        if (fallback !== null) {
            task_mem["hold_coords"] = copy(fallback.world_coords);
        } else {
            const spawn = this.owner.ai.squad.faction_tactical.spawn_location;
            task_mem["hold_coords"] = copy(spawn);
        }
    }

    claim_squad(squad: any, distance: any, control_distance: any) {
        // take an unclaimed squad when this commander is the closest in range
        if (distance === null || distance > control_distance) {
            return false;
        }
        if (this.closer_commander(squad.squad_leader.world_coords, distance)) {
            return false;
        }
        squad.command_squad = this.owner.ai.squad;
        return true;
    }

    closer_commander(leader_coords: any, my_distance: any) {
        // true when another living field commander is closer to this leader
        const tactical = this.owner.ai.squad.faction_tactical;
        for (const squad of tactical.squads) {
            const commander = squad.field_commander();
            if (commander === null || commander === this.owner) {
                continue;
            }
            if (commander.ai.blood_pressure < 1) {
                continue;
            }
            const distance = math_2d.get_distance(commander.world_coords, leader_coords);
            if (distance > commander.ai.command_ai.command_range()) {
                continue;
            }
            if (distance < my_distance) {
                return true;
            }
            // a tie goes to one commander so both do not claim the squad
            if (distance === my_distance && commander.name < this.owner.name) {
                return true;
            }
        }
        return false;
    }

    command_radio() {
        // a radio this command group can transmit on, or None
        for (const member of this.owner.ai.squad.members) {
            const pickup = member.ai.large_pickup;
            if (pickup !== null && is_truthy(pickup.is_radio)) {
                return pickup;
            }
            if (member.ai.in_vehicle() === false) {
                continue;
            }
            const crew = mapping_get(member.ai.memory, "task_vehicle_crew", null);
            if (crew === null) {
                continue;
            }
            const role = mapping_get(crew, "vehicle_role", null);
            if (role === null || role.vehicle === null) {
                continue;
            }
            const radio = role.vehicle.ai.radio;
            if (radio === null) {
                continue;
            }
            // the radio operator's set, or the one in the commander's vehicle
            if (is_truthy(role.is_radio_operator) || member === this.owner) {
                return radio;
            }
        }
        return null;
    }

    command_range() {
        // how far this commander can hold a squad
        if (this.has_command_radio()) {
            return RADIO_CONTROL_DISTANCE;
        }
        return CONTROL_DISTANCE;
    }

    cover_counts(squads: any) {
        // how many subordinate squads already have an order for each area
        const counts = new Map();
        for (const squad of squads) {
            const order = this.subordinate_order(squad);
            if (order === null || order.world_area === null) {
                continue;
            }
            const area = order.world_area;
            counts.set(area, map_get(counts, area, 0) + 1);
        }
        return counts;
    }

    defenders_gone(area: any) {
        // true when friendlies were in the area and the latest count is zero
        const watch = map_get(this.plan().watched, area, null);
        if (watch === null || watch.samples.length < 2) {
            return false;
        }
        const samples = watch.samples;
        const previous = samples.at(-2)[1];
        const latest = samples.at(-1)[1];
        if (previous > 0 && latest <= 0) {
            return true;
        }
        return false;
    }

    desired_objective_squads(objective: any, controlled: any) {
        // how many squads to concentrate on the main objective
        // floor, not trunc: a negative length would still round toward -infinity
        const base = Math.min(3, Math.max(2, Math.floor(controlled.length / 2)));
        const tactical = this.owner.ai.squad.faction_tactical;
        const friendly = count_or_zero(tactical.get_area_friendly_count(objective));
        const enemy = count_or_zero(tactical.get_area_enemy_count(objective));
        if (enemy > friendly) {
            return Math.min(4, Math.max(base + 1, 2), Math.max(2, controlled.length - 1));
        }
        return base;
    }

    ensure_memory() {
        // task_command memory, including the plan kept on this commander
        const memory = this.owner.ai.memory;
        let task_mem: any;
        if (HAS_OWN.call(memory, "task_command")) {
            task_mem = memory["task_command"];
        } else {
            task_mem = {
                "last_think_time": -100,
                "think_interval": 0,
                "hold_coords": null,
            };
            memory["task_command"] = task_mem;
        }
        if (!HAS_OWN.call(task_mem, "plan")) {
            task_mem["plan"] = {
                "objective": null,
                "fallback": null,
                "watched": new Map(),
                "abandoned": new Map(),
                "strength": new Map(),
            };
        }
        return task_mem;
    }

    fallback_area(objective: any) {
        // the uncontested friendly area closest to the faction spawn
        const tactical = this.owner.ai.squad.faction_tactical;
        const faction = tactical.faction;
        const spawn = tactical.spawn_location;
        let best = null;
        let best_distance = null;
        for (const area of this.owner.world.world_areas) {
            if (area === objective) {
                continue;
            }
            if (area.faction !== faction) {
                continue;
            }
            if (is_truthy(area.is_contested)) {
                continue;
            }
            const distance = math_2d.get_distance(spawn, area.world_coords);
            if (best === null || distance < best_distance) {
                best = area;
                best_distance = distance;
            }
        }
        return best;
    }

    fight_is_lost(area: any, controlled: any) {
        // true when squads ordered here are in a fight that is going against us
        const committed = this.squads_ordered_to(controlled, area);
        if (committed.length === 0) {
            return false;
        }
        const watch = map_get(this.plan().watched, area, null);
        if (watch === null) {
            return false;
        }
        const elapsed = this.owner.world.world_seconds - watch.since;
        if (elapsed < SETTLE_SECONDS) {
            return false;
        }
        const samples = watch.samples;
        if (samples.length < 2) {
            return false;
        }
        let earlier_friendly = null;
        if (samples.length >= 3) {
            earlier_friendly = samples.at(-3)[1];
        }
        const previous = samples.at(-2);
        const latest = samples.at(-1);
        const previous_bad = this.reading_is_bad(previous[1], previous[2], earlier_friendly);
        const latest_bad = this.reading_is_bad(latest[1], latest[2], previous[1]);
        if (previous_bad && latest_bad) {
            return true;
        }
        // a squad cut in half, with the enemy already ahead, is lost too
        if (latest[2] > latest[1]) {
            const strength = this.plan().strength;
            for (const squad of committed) {
                const record = map_get(strength, squad, null);
                if (record === null || record.area !== area) {
                    continue;
                }
                if (record.count <= 0) {
                    continue;
                }
                if (squad.members.length * 2 <= record.count) {
                    return true;
                }
            }
        }
        return false;
    }

    has_command_radio() {
        // true when the command squad can give orders by radio
        for (const member of this.owner.ai.squad.members) {
            const pickup = member.ai.large_pickup;
            if (pickup !== null && is_truthy(pickup.is_radio)) {
                return true;
            }
            if (member.ai.in_vehicle() === false) {
                continue;
            }
            const crew = mapping_get(member.ai.memory, "task_vehicle_crew", null);
            if (crew === null) {
                continue;
            }
            const role = mapping_get(crew, "vehicle_role", null);
            if (role === null) {
                continue;
            }
            // a command-squad man in the radio operator seat
            if (is_truthy(role.is_radio_operator)) {
                return true;
            }
            // the commander riding in a vehicle that has a radio
            if (member === this.owner && role.vehicle !== null) {
                if (role.vehicle.ai.radio !== null) {
                    return true;
                }
            }
        }
        return false;
    }

    issue_objectives() {
        // concentrate squads on the plan's objective, then cover or reinforce priority areas
        const controlled = this.owner.ai.squad.commanded_squads;
        if (controlled.length === 0) {
            return;
        }
        const priority = this.priority_areas();
        if (priority.length === 0) {
            return;
        }

        const counts = this.cover_counts(controlled);
        let issued = 0;
        while (issued < MAX_ORDERS_PER_THINK) {
            const target = this.pick_target(priority, counts, controlled);
            if (target === null) {
                break;
            }

            const eligible = [];
            for (const squad of controlled) {
                if (this.subordinate_eligible(squad, priority, counts, target) === false) {
                    continue;
                }
                eligible.push(squad);
            }
            if (eligible.length === 0) {
                break;
            }

            // with several squads, the one closest to the commander stays back
            if (controlled.length >= RESERVE_MIN_CONTROLLED && eligible.length > 1) {
                const reserve = this.nearest_squad(eligible, this.owner.world_coords);
                list_remove_first(eligible, reserve);
                if (eligible.length === 0) {
                    break;
                }
            }

            const chosen = this.nearest_squad(eligible, target.world_coords);
            const old_order = this.subordinate_order(chosen);
            if (old_order !== null && old_order.world_area !== null) {
                const old_area = old_order.world_area;
                counts.set(old_area, Math.max(0, map_get(counts, old_area, 0) - 1));
            }
            counts.set(target, map_get(counts, target, 0) + 1);

            this.write_defend(chosen, target);
            issued += 1;
        }
    }

    keep_hold_position() {
        // walk the command group to its hold when it has drifted off
        if (this.owner.ai.in_vehicle()) {
            return;
        }
        const task_command = mapping_get(this.owner.ai.memory, "task_command", null);
        const hold = mapping_get(task_command, "hold_coords", null);
        if (hold === null) {
            return;
        }
        const distance = math_2d.get_distance(this.owner.world_coords, hold);
        if (distance > HOLD_DISTANCE) {
            this.owner.ai.switch_task_move_to_location(hold, null);
        }
    }

    leader_distance(squad: any) {
        // distance from this commander to the squad leader, or None
        const leader = squad.squad_leader;
        if (leader === null) {
            return null;
        }
        if (leader.ai.blood_pressure < 1) {
            return null;
        }
        return math_2d.get_distance(this.owner.world_coords, leader.world_coords);
    }

    maybe_think() {
        // slow think. claim nearby squads, then follow or abandon the plan
        if (this.owner.ai.is_field_commander === false) {
            return;
        }

        const task_mem = this.ensure_memory();
        const elapsed = this.owner.world.world_seconds - task_mem["last_think_time"];
        if (task_mem["think_interval"] > 0 && elapsed < task_mem["think_interval"]) {
            return;
        }

        task_mem["last_think_time"] = this.owner.world.world_seconds;
        task_mem["think_interval"] = random.uniform(15, 30);

        const controlled = this.refresh_controlled_squads();
        this.sample_plan(controlled);
        this.recall_lost_fights(controlled);
        this.revise_plan();
        this.issue_objectives();
        this.choose_hold();
    }

    nearest_squad(squads: any, coords: any) {
        // the squad whose leader is closest to coords
        let chosen = squads[0];
        let chosen_distance = math_2d.get_distance(chosen.squad_leader.world_coords, coords);
        for (let i = 1; i < squads.length; i++) {
            const squad = squads[i];
            const distance = math_2d.get_distance(squad.squad_leader.world_coords, coords);
            if (distance < chosen_distance) {
                chosen = squad;
                chosen_distance = distance;
            }
        }
        return chosen;
    }

    pick_objective() {
        // the contested or hostile area this commander will try to win
        const tactical = this.owner.ai.squad.faction_tactical;
        const choices = [];
        for (const area of this.priority_areas()) {
            if (this.area_on_cooldown(area)) {
                continue;
            }
            choices.push(area);
        }
        if (choices.length === 0) {
            return null;
        }
        sort_stable(choices, (area) => [
            is_truthy(area.is_contested) ? 0 : 1,
            -(count_or_zero(tactical.get_area_enemy_count(area))),
        ]);
        return choices[0];
    }

    pick_target(priority: any, counts: any, controlled: any) {
        // next priority area needing squads: objective push, uncovered, or outnumbered
        const plan = this.plan();
        const objective = plan.objective;
        if (
            objective !== null
            && contains(priority, objective)
            && this.area_on_cooldown(objective) === false
        ) {
            if (map_get(counts, objective, 0) < this.desired_objective_squads(objective, controlled)) {
                return objective;
            }
        }

        const uncovered = this.pick_uncovered(priority, counts, objective);
        if (uncovered !== null) {
            return uncovered;
        }

        // reinforce another contested area where we are outnumbered
        const tactical = this.owner.ai.squad.faction_tactical;
        const outnumbered = [];
        for (const area of priority) {
            if (area.is_contested === false) {
                continue;
            }
            if (this.area_on_cooldown(area)) {
                continue;
            }
            if (map_get(counts, area, 0) >= 2) {
                continue;
            }
            const friendly = count_or_zero(tactical.get_area_friendly_count(area));
            const enemy = count_or_zero(tactical.get_area_enemy_count(area));
            if (enemy > friendly) {
                outnumbered.push([enemy - friendly, area]);
            }
        }
        if (outnumbered.length > 0) {
            sort_stable(outnumbered, (item) => -(item[0]));
            return outnumbered[0][1];
        }

        return null;
    }

    pick_uncovered(priority: any, counts: any, objective: any) {
        // an uncovered priority area, preferring the plan objective
        const tactical = this.owner.ai.squad.faction_tactical;
        const uncovered = [];
        for (const area of priority) {
            if (map_get(counts, area, 0) > 0) {
                continue;
            }
            if (this.area_on_cooldown(area)) {
                continue;
            }
            uncovered.push(area);
        }
        if (uncovered.length === 0) {
            return null;
        }
        sort_stable(uncovered, (area) => [
            area === objective ? 0 : 1,
            is_truthy(area.is_contested) ? 0 : 1,
            -(count_or_zero(tactical.get_area_enemy_count(area))),
        ]);
        return uncovered[0];
    }

    plan() {
        // the plan dict stored on this commander's task memory
        return this.ensure_memory()["plan"];
    }

    priority_areas() {
        // contested areas, then areas held by a hostile faction
        const tactical = this.owner.ai.squad.faction_tactical;
        const areas = [];
        for (const area of this.owner.world.world_areas) {
            if (is_truthy(area.is_contested)) {
                areas.push(area);
            } else if (contains(tactical.hostile_factions, area.faction)) {
                areas.push(area);
            }
        }
        return areas;
    }

    pull_back(controlled: any, area: any) {
        // order squads on this area to move to the rear rally point
        const fallback = mapping_get(this.plan(), "fallback", null);
        let dest_name: any;
        let dest_coords: any;
        let use_area_locations: any;
        if (fallback === null || fallback === area) {
            const tactical = this.owner.ai.squad.faction_tactical;
            dest_name = "the rear";
            dest_coords = copy(tactical.spawn_location);
            use_area_locations = false;
        } else {
            dest_name = fallback.name;
            dest_coords = null;
            use_area_locations = true;
        }

        let ordered = false;
        for (const squad of this.squads_ordered_to(controlled, area)) {
            const leader = squad.squad_leader;
            if (leader === null) {
                continue;
            }
            if (use_area_locations) {
                dest_coords = copy(fallback.get_location());
            }
            const order = new TacticalOrder();
            order.order_move_to_location = true;
            order.world_coords = copy(dest_coords);
            order.order_text = `fall back to ${dest_name}`;
            order.is_retreat = true;
            leader.ai.give_squad_order(order);
            this.release_squad(squad, order.world_coords);
            squad.last_command_order_time = this.owner.world.world_seconds;
            this.owner.ai.add_journal_entry(`Ordered ${leader.name} to fall back from ${area.name} to ${dest_name}`);
            leader.ai.add_journal_entry(`Order from ${this.owner.name}: fall back to ${dest_name}`);
            this.announce_order(
                leader,
                `Order from ${this.owner.name}: fall back to ${dest_name}`,
                `${this.owner.name} to ${leader.name}'s squad: fall back from ${area.name} to ${dest_name}`,
            );
            this.owner.ai.speak(`${leader.name}, fall back to ${dest_name}`);
            ordered = true;
        }

        if (ordered === false) {
            this.owner.ai.add_journal_entry(`Gave up ${area.name}`);
        }
        this.abandon_area(area);
    }

    reading_is_bad(friendly: any, enemy: any, earlier_friendly: any) {
        // true when this one count says the fight is going against us
        if (friendly <= 0) {
            return false;
        }
        if (enemy >= friendly * LOST_OUTNUMBER) {
            return true;
        }
        if (earlier_friendly === null) {
            return false;
        }
        if (enemy > friendly && friendly < earlier_friendly) {
            return true;
        }
        return false;
    }

    recall_lost_fights(controlled: any) {
        // pull squads off every area this commander has lost
        const objective = mapping_get(this.plan(), "objective", null);
        this.plan().fallback = this.fallback_area(objective);

        const areas = [];
        for (const squad of controlled) {
            const order = this.subordinate_order(squad);
            if (order === null || order.world_area === null) {
                continue;
            }
            const area = order.world_area;
            if (contains(areas, area)) {
                continue;
            }
            if (this.fight_is_lost(area, controlled) || this.defenders_gone(area)) {
                areas.push(area);
            }
        }
        for (const area of areas) {
            this.pull_back(controlled, area);
        }
    }

    redirect_squad_vehicles(squad: any, destination: any) {
        // pivot squad vehicles currently driving elsewhere to the new destination
        const seen_vehicles = [];
        for (const member of squad.members) {
            if (is_truthy(member.is_player) || member.ai.blood_pressure < 1) {
                continue;
            }
            if (member.ai.in_vehicle() === false) {
                continue;
            }
            const crew = mapping_get(member.ai.memory, "task_vehicle_crew", null);
            if (crew === null) {
                continue;
            }
            const role = mapping_get(crew, "vehicle_role", null);
            if (role === null || role.vehicle === null) {
                continue;
            }
            const vehicle = role.vehicle;
            if (contains(seen_vehicles, vehicle)) {
                continue;
            }
            seen_vehicles.push(vehicle);

            // do not override a player crew, an active retreat, or combat close-with
            let busy = false;
            for (const vrole of vehicle.ai.vehicle_crew) {
                if (!is_truthy(vrole.role_occupied)) {
                    continue;
                }
                if (is_truthy(vrole.human.is_player)) {
                    busy = true;
                    break;
                }
                const vmem = mapping_get(vrole.human.ai.memory, "task_vehicle_crew", null);
                if (vmem === null) {
                    continue;
                }
                const vorder = mapping_get(vmem, "vehicle_order", null);
                if (vorder !== null && (vorder.is_retreat || vorder.order_close_with_enemy)) {
                    busy = true;
                    break;
                }
            }
            if (busy) {
                continue;
            }

            // clear stale drive orders so the driver adopts the new destination immediately
            for (const vrole of vehicle.ai.vehicle_crew) {
                if (!is_truthy(vrole.role_occupied)) {
                    continue;
                }
                const vmem = mapping_get(vrole.human.ai.memory, "task_vehicle_crew", null);
                if (vmem !== null) {
                    const vorder = mapping_get(vmem, "vehicle_order", null);
                    if (vorder !== null && vorder.order_drive_to_coords) {
                        vmem["vehicle_order"] = null;
                    }
                }
            }

            const new_order = new VehicleOrder();
            new_order.order_drive_to_coords = true;
            new_order.world_coords = copy(destination);
            if (is_truthy(vehicle.ai.is_transport)) {
                new_order.exit_vehicle_when_finished = true;
            }
            crew["vehicle_order"] = new_order;
        }
    }

    refresh_controlled_squads() {
        // claim squads near this commander and release the ones who have left.
        //
        //         a squad whose command_squad is another living commander is left alone.
        //         a squad this commander holds is released once its leader is beyond
        //         his command range. a radio stretches that range. a command group
        //         whose field commander is dead is cleared so someone else can claim it.
        //
        const my_squad = this.owner.ai.squad;
        const tactical = my_squad.faction_tactical;
        const control_distance = this.command_range();
        const controlled = [];
        for (const squad of tactical.squads) {
            if (squad === my_squad) {
                continue;
            }
            if (squad.members.length === 0) {
                if (squad.command_squad === my_squad) {
                    squad.command_squad = null;
                }
                continue;
            }
            if (squad.field_commander() !== null) {
                continue;
            }
            if (this.squad_has_player(squad)) {
                if (squad.command_squad === my_squad) {
                    squad.command_squad = null;
                }
                continue;
            }

            // a dead commander's claim should not keep the squad out of the war
            const other = squad.command_squad;
            if (other !== null && other !== my_squad) {
                if (other.field_commander() === null) {
                    squad.command_squad = null;
                } else {
                    continue;
                }
            }

            const distance = this.leader_distance(squad);
            if (squad.command_squad === my_squad) {
                if (distance === null) {
                    controlled.push(squad);
                    continue;
                }
                if (distance > control_distance) {
                    squad.command_squad = null;
                    continue;
                }
                controlled.push(squad);
                continue;
            }

            if (this.claim_squad(squad, distance, control_distance)) {
                controlled.push(squad);
            }
        }

        my_squad.commanded_squads = controlled;
        return controlled;
    }

    release_squad(squad: any, dest_coords: any) {
        // pull every living squad member out of combat onto the fallback move
        const seen_vehicles = [];
        for (const member of squad.members) {
            if (is_truthy(member.is_player) || member.ai.blood_pressure < 1) {
                continue;
            }
            if (member.ai.in_vehicle()) {
                const crew = mapping_get(member.ai.memory, "task_vehicle_crew", null);
                if (crew === null) {
                    continue;
                }
                const role = mapping_get(crew, "vehicle_role", null);
                if (role === null || role.vehicle === null) {
                    continue;
                }
                const vehicle = role.vehicle;
                if (contains(seen_vehicles, vehicle)) {
                    continue;
                }
                seen_vehicles.push(vehicle);
                // clear any non-retreat orders on this vehicle's crew
                for (const vrole of vehicle.ai.vehicle_crew) {
                    if (!is_truthy(vrole.role_occupied)) {
                        continue;
                    }
                    const vmem = mapping_get(vrole.human.ai.memory, "task_vehicle_crew", null);
                    if (vmem !== null) {
                        vmem["vehicle_order"] = null;
                    }
                }
                // is_retreat is kept by the driver ahead of a close-with order
                const vehicle_order = new VehicleOrder();
                vehicle_order.order_drive_to_coords = true;
                vehicle_order.world_coords = copy(dest_coords);
                vehicle_order.is_retreat = true;
                crew["vehicle_order"] = vehicle_order;
                continue;
            }

            if (mapping_get(member.ai.memory, "current_task", null) === "task_exit_vehicle") {
                continue;
            }
            delete member.ai.memory["task_engage_enemy"];
            member.ai.switch_task_move_to_location(dest_coords, null, true);
        }
    }

    revise_plan() {
        // keep one objective, and a rear area to fall back to
        const plan = this.plan();
        const objective = plan.objective;
        if (objective !== null) {
            const still_there = contains(this.owner.world.world_areas, objective);
            if (still_there === false || this.area_is_ours(objective)) {
                plan.watched.delete(objective);
                plan.objective = null;
            } else if (this.area_on_cooldown(objective)) {
                plan.objective = null;
            }
        }
        if (plan.objective === null) {
            plan.objective = this.pick_objective();
        }
        plan.fallback = this.fallback_area(plan.objective);
    }

    sample_plan(controlled: any) {
        // record friendly and enemy counts for areas our squads are ordered to
        const plan = this.plan();
        const tactical = this.owner.ai.squad.faction_tactical;
        const now = this.owner.world.world_seconds;
        const areas = [];
        if (plan.objective !== null) {
            areas.push(plan.objective);
        }
        const strength = plan.strength;
        for (const squad of controlled) {
            const order = this.subordinate_order(squad);
            if (order === null || order.world_area === null) {
                continue;
            }
            if (!contains(areas, order.world_area)) {
                areas.push(order.world_area);
            }
            const record = map_get(strength, squad, null);
            if (record === null || record.area !== order.world_area) {
                strength.set(squad, {"area": order.world_area, "count": squad.members.length});
            }
        }

        const seen = [];
        for (const area of areas) {
            seen.push(area);
            const friendly = count_or_zero(tactical.get_area_friendly_count(area));
            const enemy = count_or_zero(tactical.get_area_enemy_count(area));
            let watch = map_get(plan.watched, area, null);
            if (watch === null) {
                watch = {"since": now, "samples": []};
                plan.watched.set(area, watch);
            }
            watch.samples.push([now, friendly, enemy]);
            if (watch.samples.length > 4) {
                watch.samples.shift();
            }
        }

        for (const area of Array.from(plan.watched.keys())) {
            if (!contains(seen, area)) {
                plan.watched.delete(area);
            }
        }

        const living = new Set(controlled);
        for (const squad of Array.from(strength.keys())) {
            if (!living.has(squad)) {
                strength.delete(squad);
            }
        }
    }

    send_order_net(line: any) {
        // print an order for this faction's player, and transmit it if we can.
        //
        //         the player hears his own side anywhere on the map. another faction
        //         hears it only by standing near a set that is actually in the world.
        //
        const shown = "[radio] " + line;
        const player = this.owner.world.player;
        if (player !== null && player.ai.squad !== null) {
            if (player.ai.squad.faction === this.owner.ai.squad.faction) {
                if (!contains(this.owner.world.text_queue, shown)) {
                    this.owner.world.text_queue.splice(0, 0, shown);
                }
            }
        }

        const radio = this.command_radio();
        const tactical = this.owner.ai.squad.faction_tactical;
        if (radio === null || tactical === null) {
            return;
        }
        const frequency = tactical.radio_frequency;
        if (radio.ai.power_on === false || radio.ai.current_frequency !== frequency) {
            radio.ai.current_frequency = frequency;
            radio.ai.turn_power_on();
        }
        radio.ai.send_message(line);
    }

    squad_has_player(squad: any) {
        // true when the player is in this squad
        for (const member of squad.members) {
            if (is_truthy(member.is_player)) {
                return true;
            }
        }
        return false;
    }

    squads_ordered_to(squads: any, area: any) {
        // controlled squads whose current order points at this area
        const found = [];
        for (const squad of squads) {
            const order = this.subordinate_order(squad);
            if (order === null || order.world_area === null) {
                continue;
            }
            if (order.world_area === area) {
                found.push(squad);
            }
        }
        return found;
    }

    subordinate_eligible(squad: any, priority: any, counts: any = null, target: any = null) {
        // true when this squad can take a new attack order
        const leader = squad.squad_leader;
        if (leader === null) {
            return false;
        }
        for (const member of squad.members) {
            if (is_truthy(member.is_player)) {
                return false;
            }
        }
        if (leader.ai.blood_pressure < 1) {
            return false;
        }
        // empty target lists are falsy. vehicle_targets is read only when human_targets is empty.
        if (is_truthy(leader.ai.human_targets) || is_truthy(leader.ai.vehicle_targets)) {
            return false;
        }
        if (mapping_get(leader.ai.memory, "current_task", null) === "task_engage_enemy") {
            return false;
        }
        if (squad.last_command_order_time > 0) {
            const since = this.owner.world.world_seconds - squad.last_command_order_time;
            if (since < RETASK_SECONDS) {
                return false;
            }
        }

        const order = this.subordinate_order(squad);
        if (order === null) {
            return true;
        }
        if (is_truthy(order.is_retreat)) {
            return false;
        }
        if (target !== null && order.world_area === target) {
            return false;
        }

        // squads on a quiet area or random move can be redirected right away
        if (order.world_area === null || !contains(priority, order.world_area)) {
            return true;
        }

        // keep squads already assigned to the main objective
        const objective = mapping_get(this.plan(), "objective", null);
        if (order.world_area === objective) {
            return false;
        }

        // only redirect off another priority area to reinforce the main objective,
        // and only when that area has spare squads and this squad hasn't arrived there
        if (target === null || target !== objective) {
            return false;
        }
        if (counts === null || map_get(counts, order.world_area, 0) <= 1) {
            return false;
        }
        const dist_to_area = math_2d.get_distance(leader.world_coords, order.world_area.world_coords);
        if (dist_to_area <= order.world_area.size) {
            return false;
        }
        return true;
    }

    subordinate_order(squad: any) {
        // the squad leader's current tactical order, or None
        const leader = squad.squad_leader;
        if (leader === null) {
            return null;
        }
        const task_mem = mapping_get(leader.ai.memory, "task_squad_leader", null);
        if (task_mem === null) {
            return null;
        }
        const orders = mapping_get(task_mem, "orders", null);
        if (orders === null || orders.length === 0) {
            return null;
        }
        return orders[0];
    }

    update_task_command() {
        // command group task. assigns objectives, then yields to general think
        if (is_truthy(this.owner.ai.is_civilian) || this.owner.ai.is_field_commander === false) {
            this.owner.ai.switch_task_think();
            return;
        }

        this.maybe_think();
        this.keep_hold_position();

        // still on this task: go fight, scavenge, and heal like any other soldier
        if (mapping_get(this.owner.ai.memory, "current_task", null) === "task_command") {
            this.owner.ai.switch_task_think();
        }
    }

    write_defend(squad: any, area: any) {
        // defend order for one squad, aimed at a free point in the area
        const tactical = this.owner.ai.squad.faction_tactical;
        const destination = copy(area.get_location());
        const order = new TacticalOrder();
        order.order_defend_area = true;
        order.world_area = area;
        order.world_coords = destination;
        order.threat_direction = tactical.get_threat_direction(destination);
        order.order_text = `defend ${area.name}`;

        const leader = squad.squad_leader;
        leader.ai.give_squad_order(order);
        this.redirect_squad_vehicles(squad, destination);
        squad.last_command_order_time = this.owner.world.world_seconds;
        this.owner.ai.add_journal_entry(`Ordered ${leader.name} to defend ${area.name}`);
        leader.ai.add_journal_entry(`Order from ${this.owner.name}: defend ${area.name}`);
        this.announce_order(
            leader,
            `Order from ${this.owner.name}: defend ${area.name}`,
            `${this.owner.name} to ${leader.name}'s squad: defend ${area.name}`,
        );
        this.owner.ai.speak(`${leader.name}, defend ${area.name}`);
    }

}
