/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : squad leader specific ai logic extracted from ai_human.ts
 */

import * as random from "../ts_compat/random.js";
import { copy } from "../ts_compat/copy.js";
import * as math_2d from "../engine/math_2d.js";
import { VehicleOrder } from "../engine/vehicle_order.js";
import { TacticalOrder } from "../engine/tactical_order.js";

const HAS_OWN = Object.prototype.hasOwnProperty;
const PLAIN_OBJECT = Object.prototype;

// Leader must stay this close to a defend point. Building cover for a
// defend order is only used when the building itself is inside this radius.
const DEFEND_RADIUS = 300;
// Seconds an uncontested defend order is held after the leader arrives
// before the squad is free to take a new tactical decision.
const UNCONTESTED_DEFEND_HOLD_SECONDS = 75;

// Python truthiness. false, 0, "", null, [], and {} are false.
// A class instance stays true even when it has no fields.
function is_set(value: any): boolean {
    if (value === true) {
        return true;
    }
    if (value === false || value == null) {
        return false;
    }
    const kind = typeof value;
    if (kind === "number") {
        return value !== 0;
    }
    if (kind === "string") {
        return value.length !== 0;
    }
    if (kind !== "object") {
        return true;
    }
    if (Array.isArray(value)) {
        return value.length !== 0;
    }
    if (value instanceof Map || value instanceof Set) {
        return value.size !== 0;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto === PLAIN_OBJECT || proto === null) {
        for (const key in value) {
            if (HAS_OWN.call(value, key)) {
                return true;
            }
        }
        return false;
    }
    return true;
}

// Python `a or b` returns a when a is truthy, otherwise b.
// [] and {} are falsy, so they fall through to b.
function or_value(a: any, b: any): any {
    return is_set(a) ? a : b;
}

// dict.get. A stored 0, false, "", or null is a value, not a missing key.
// Inherited keys are not a hit.
function mapping_get(obj: any, key: string, default_value: any = null): any {
    if (obj == null) {
        throw new TypeError("object has no attribute 'get'");
    }
    if (typeof obj === "object" && HAS_OWN.call(obj, key)) {
        return obj[key];
    }
    return default_value;
}

// obj[key] for a string key. Missing keys throw. Falsy stored values are returned.
function require_own(obj: any, key: string): any {
    if (obj == null || typeof obj !== "object") {
        throw new TypeError("object is not subscriptable");
    }
    if (Array.isArray(obj)) {
        throw new TypeError("list indices must be integers");
    }
    if (!HAS_OWN.call(obj, key)) {
        throw new Error("KeyError: " + key);
    }
    return obj[key];
}

// len(). Arrays and strings use .length. Plain dicts count own keys, so {} is 0.
function seq_len(value: any): number {
    if (Array.isArray(value) || typeof value === "string") {
        return value.length;
    }
    if (value instanceof Map || value instanceof Set) {
        return value.size;
    }
    if (value != null && typeof value === "object") {
        let n = 0;
        for (const key in value) {
            if (HAS_OWN.call(value, key)) {
                n += 1;
            }
        }
        return n;
    }
    throw new TypeError("object has no len()");
}

// Iteration. Arrays are returned as-is. A plain dict yields its own keys.
function items_of(value: any): any[] {
    if (Array.isArray(value)) {
        return value;
    }
    if (value instanceof Map) {
        return Array.from(value.keys());
    }
    if (value instanceof Set) {
        return Array.from(value.values());
    }
    if (value != null && typeof value === "object") {
        return Object.keys(value);
    }
    throw new TypeError("object is not iterable");
}

// == for the values this file compares: primitives, bool/int, and arrays by value.
// Distinct objects are equal only when they are the same reference.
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

// `item in container`. Array members compare by value. Dict membership is by key.
function contains(container: any, item: any): boolean {
    if (typeof container === "string") {
        return container.indexOf(String(item)) !== -1;
    }
    const items = items_of(container);
    for (let i = 0; i < items.length; i++) {
        if (same_value(items[i], item)) {
            return true;
        }
    }
    return false;
}

// list.remove: first match, in place. Callers pass orders[0] and rely on the
// throw when that value is not a member.
function list_remove(arr: any[], item: any): void {
    const idx = arr.indexOf(item);
    if (idx === -1) {
        throw new Error("list.remove(x): x not in list");
    }
    arr.splice(idx, 1);
}

export class AIHumanSquadLeader {
    owner: any;

    constructor(owner: any) {
        this.owner = owner;
    }

    push_squad_order(order: any) {
        require_own(require_own(this.owner.ai.memory, "task_squad_leader"), "orders").push(order);
    }

    review_orders() {
        // review tactical orders return true if a action was taken

        // ---------------------------------------------------------------------------
        const close_distance = DEFEND_RADIUS;

        // note this can be called from inside a vehicle or from on foot
        // vehicle crew calls this for whoever is squad.squad_leader, which
        // does not guarantee task_squad_leader memory exists (civilians never
        // get switch_task_squad_leader)
        if (is_set(this.owner.ai.is_civilian)) {
            return false;
        }
        const task_mem = mapping_get(this.owner.ai.memory, "task_squad_leader");
        if (task_mem === null) {
            return false;
        }

        // this is a list of TacticalOrder objects
        const orders = require_own(task_mem, "orders");

        if (seq_len(orders) === 0) {
            this.tactical_decision();
            return false;
        }

        const order = orders[0];

        if (is_set(order.order_defend_area)) {
            const distance = math_2d.get_distance(this.owner.world_coords, order.world_coords);
            if (distance > close_distance) {
                if (is_set(this.owner.ai.in_vehicle())) {
                    const vehicle_order = new VehicleOrder();
                    vehicle_order.order_drive_to_coords = true;
                    vehicle_order.world_coords = copy(order.world_coords);
                    const crew = require_own(this.owner.ai.memory, "task_vehicle_crew");
                    const role = require_own(crew, "vehicle_role");
                    if (is_set(role.vehicle.ai.is_transport)) {
                        vehicle_order.exit_vehicle_when_finished = true;
                    }

                    // the driver will grab this when out of orders
                    crew["vehicle_order"] = vehicle_order;
                    return true;
                }
                // we must be on foot
                this.owner.ai.switch_task_move_to_location(order.world_coords, null);
                return true;
            } else {
                if (is_set(order.world_area.is_contested)) {
                    order.was_contested = true;
                    // contested ground resets the uncontested hold clock
                    order.uncontested_hold_start = null;
                } else if (is_set(order.was_contested)) {
                    list_remove(orders, order);
                } else {
                    // never contested: hold the point, then complete so the
                    // squad can redeploy through tactical_decision
                    const now = this.owner.world.world_seconds;
                    if (order.uncontested_hold_start == null) {
                        order.uncontested_hold_start = now;
                    } else if ((now - order.uncontested_hold_start) >= UNCONTESTED_DEFEND_HOLD_SECONDS) {
                        list_remove(orders, order);
                    }
                }

                // building awareness: seek closest building for cover when defending
                // or when there has been recent gunfire in this grid square.
                // the building must sit inside the defend radius so cover-seeking
                // cannot pull the leader back out past close_distance.
                const building = this.owner.ai.closest_building;
                if (building !== null && this.building_in_defend_radius(building, order.world_coords)) {
                    const bdist = math_2d.get_distance(this.owner.world_coords, building.world_coords);
                    const cover_dist = building.collision_radius * 0.5;
                    if (bdist > cover_dist) {
                        const recent_fire = (this.owner.grid_square.last_gun_fired + 30) > this.owner.world.world_seconds;
                        if (is_set(or_value(order.order_defend_area, recent_fire))) {
                            if (!is_set(this.owner.ai.in_vehicle())) {
                                this.owner.ai.switch_task_move_to_location(building.world_coords, null);
                                return true;
                            }
                        }
                    }
                }
                return false;
            }
        }
        if (is_set(order.order_move_to_location)) {
            const distance = math_2d.get_distance(this.owner.world_coords, order.world_coords);
            if (distance > close_distance) {
                if (is_set(this.owner.ai.in_vehicle())) {
                    const vehicle_order = new VehicleOrder();
                    vehicle_order.order_drive_to_coords = true;
                    vehicle_order.world_coords = copy(order.world_coords);
                    vehicle_order.is_retreat = order.is_retreat;
                    const crew = require_own(this.owner.ai.memory, "task_vehicle_crew");
                    const role = require_own(crew, "vehicle_role");
                    if (is_set(role.vehicle.ai.is_transport)) {
                        vehicle_order.exit_vehicle_when_finished = true;
                    }

                    // the driver will grab this when out of orders
                    crew["vehicle_order"] = vehicle_order;
                    return true;
                }
                // we must be on foot
                this.owner.ai.switch_task_move_to_location(order.world_coords, null, order.is_retreat);
                return true;
            } else {
                list_remove(orders, order);
                return false;
            }
        }

        // unknown order type: drop it so the queue cannot wedge
        if (Array.isArray(orders)) {
            orders.shift();
        }
        return false;
    }

    building_in_defend_radius(building: any, defend_coords: any): boolean {
        if (building === null || defend_coords == null) {
            return false;
        }
        return math_2d.get_distance(building.world_coords, defend_coords) <= DEFEND_RADIUS;
    }

    tactical_decision() {
        // the squad leader makes a tactical decision and generates a new order

        // ---------------------------------------------------------------------------
        const human_targets = this.owner.ai.human_targets;
        const vehicle_targets = this.owner.ai.vehicle_targets;
        if (human_targets.length + vehicle_targets.length > 0) {
            if (vehicle_targets.length > this.owner.ai.squad.vehicles.length) {
                let friendly_area = null;
                const areas = items_of(this.owner.world.world_areas);
                const faction = this.owner.ai.squad.faction;
                for (let i = 0; i < areas.length; i++) {
                    const area = areas[i];
                    if (same_value(area.faction, faction)) {
                        friendly_area = area;
                        break;
                    }
                }
                if (friendly_area !== null) {
                    const tactical_order = new TacticalOrder();
                    tactical_order.order_move_to_location = true;
                    tactical_order.world_coords = copy(friendly_area.get_location());
                    this.push_squad_order(tactical_order);

                    this.owner.ai.add_journal_entry(`Ordered squad to fall back to ${friendly_area.name}`);
                    this.owner.ai.speak(`Squad fall back to ${friendly_area.name}!`);

                    return;
                }
            }

            // default - stay and fight. do we need a order here ?
            return;
        }

        // respect a living field commander's objective and abandoned areas so
        // idle or newly retreated squads don't wander back into a lost fight
        let command_ai = null;
        const command_squad = this.owner.ai.squad.command_squad;
        if (command_squad !== null) {
            const commander = command_squad.field_commander();
            if (commander !== null) {
                command_ai = commander.ai.command_ai;
            }
        }

        if (command_ai !== null) {
            const objective = mapping_get(command_ai.plan(), "objective");
            if (
                objective !== null
                && contains(this.owner.world.world_areas, objective)
                && command_ai.area_is_ours(objective) === false
                && command_ai.area_on_cooldown(objective) === false
            ) {
                const tactical_order = new TacticalOrder();
                tactical_order.order_defend_area = true;
                tactical_order.world_coords = copy(objective.get_location());
                tactical_order.world_area = objective;
                this.push_squad_order(tactical_order);
                this.owner.ai.add_journal_entry(`Ordered squad to defend ${objective.name}`);
                return;
            }
        }

        // - defend a contested area -
        let contested_area = null;
        const areas = items_of(this.owner.world.world_areas);
        for (let i = 0; i < areas.length; i++) {
            const area = areas[i];
            if (is_set(area.is_contested)) {
                // Truthy cooldown skips the area. [] and {} do not.
                // The random-area filter below keeps only an explicit false.
                if (command_ai !== null && is_set(command_ai.area_on_cooldown(area))) {
                    continue;
                }
                contested_area = area;
                break;
            }
        }
        if (contested_area !== null) {
            const tactical_order = new TacticalOrder();
            tactical_order.order_defend_area = true;
            tactical_order.world_coords = copy(contested_area.get_location());
            tactical_order.world_area = contested_area;
            this.push_squad_order(tactical_order);
            this.owner.ai.add_journal_entry(`Ordered squad to defend ${contested_area.name}`);
            return;
        }

        // - move to a random area -
        let candidate_areas = this.owner.world.world_areas;
        if (command_ai !== null) {
            const source = items_of(this.owner.world.world_areas);
            const filtered = [];
            for (let i = 0; i < source.length; i++) {
                const area = source[i];
                if (command_ai.area_on_cooldown(area) === false) {
                    filtered.push(area);
                }
            }
            candidate_areas = filtered;
        }
        if (seq_len(candidate_areas) === 0) {
            return;
        }
        const random_area = random.choice(candidate_areas);
        const tactical_order = new TacticalOrder();
        tactical_order.order_move_to_location = true;
        tactical_order.world_coords = copy(random_area.get_location());
        this.push_squad_order(tactical_order);
        this.owner.ai.add_journal_entry(`Ordered squad to move to ${random_area.name}`);
        return;
    }

    think_fast() {
        // ---------------------------------------------------------------------------
        if (is_set(this.owner.ai.in_building)) {
            this.owner.ai.squad.max_distance_human = 75;
        } else {
            this.owner.ai.squad.max_distance_human = 300;
        }

        // building cover: head to closest building on recent fire (or while defending).
        // a normal move order is left alone so gunfire cannot trap the squad
        // beside a building instead of the ordered destination.
        const building = this.owner.ai.closest_building;
        if (building !== null) {
            const orders = require_own(require_own(this.owner.ai.memory, "task_squad_leader"), "orders");
            for (let i = 0; i < orders.length; i++) {
                if (is_set(orders[i].is_retreat)) {
                    return;
                }
            }
            const active = seq_len(orders) > 0 ? orders[0] : null;
            if (active !== null && is_set(active.order_move_to_location)) {
                return;
            }
            const defend_order = (active !== null && is_set(active.order_defend_area)) ? active : null;

            const recent_fire = (this.owner.grid_square.last_gun_fired + 30) > this.owner.world.world_seconds;

            const bdist = math_2d.get_distance(this.owner.world_coords, building.world_coords);
            const cover_dist = building.collision_radius * 0.5;
            let seek_cover = false;
            if (bdist > cover_dist) {
                if (defend_order !== null) {
                    seek_cover = this.building_in_defend_radius(building, defend_order.world_coords);
                } else if (recent_fire) {
                    seek_cover = true;
                }
            }
            if (seek_cover) {
                if (!is_set(this.owner.ai.in_vehicle())) {
                    this.owner.ai.switch_task_move_to_location(building.world_coords, null);
                    this.owner.ai.speak(`Take cover in that ${building.name}`);
                }
            }
        }
    }

    think_slow() {

        // ---------------------------------------------------------------------------
        const task_mem = require_own(this.owner.ai.memory, "task_squad_leader");
        task_mem["last_think_time"] = this.owner.world.world_seconds;

        // re-randomize for next think (0.5s to 5s)
        task_mem["think_interval"] = random.uniform(0.5, 5.0);

        // -- do the longer thing ---
        this.review_orders();
    }

    update_task_squad_leader() {
        // Squad leader AI task for temporary tactical oversight

        // ---------------------------------------------------------------------------
        if (is_set(this.owner.ai.is_civilian)) {
            const recent_fire = (this.owner.grid_square.last_gun_fired + 30) > this.owner.world.world_seconds;
            if (recent_fire) {
                this.owner.ai.civilian_flee_gunfire();
                return;
            }
        }

        const task_mem = require_own(this.owner.ai.memory, "task_squad_leader");
        const last_think_time = require_own(task_mem, "last_think_time");
        const think_interval = require_own(task_mem, "think_interval");

        if ((this.owner.world.world_seconds - last_think_time) > think_interval) {
            this.think_slow();
        } else {
            this.think_fast();
        }

        // if we reached the end still in task_squad_leader, yield to general think
        // so the leader periodically runs full priorities (threats, ammo, medic, etc.)
        if (mapping_get(this.owner.ai.memory, "current_task") === "task_squad_leader") {
            this.owner.ai.switch_task_think();
        }
    }

}
