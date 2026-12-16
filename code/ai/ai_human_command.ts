/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : command group leader. on a slow think he claims squads near him,
 * keeps a plan for the fight he is trying to win, and pulls those squads
 * back when that fight is lost. his own men still follow him.
 */

import { PyDict, py_bool, py_del, py_eq, py_get, py_id, py_in, py_iter, py_keys, py_len, py_list, py_list_remove, py_mapping_get, py_mapping_pop, py_set, py_slice, py_sort_inplace, py_str } from "../ts_compat/py_runtime.js";
import { py_floordiv } from "../ts_compat/python_semantics.js";

import * as random from "../ts_compat/random.js";
import { copy, deepcopy } from "../ts_compat/copy.js";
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

export class AIHumanCommand {
    owner: any;

    constructor(owner: any) {
        this.owner = owner;
    }

    abandon_area(area: any) {
        // remember that this fight was given up, and drop it as the objective
        let plan: any;

        // ---------------------------------------------------------------------------
        plan = this.plan();
        py_set(py_get(plan, "abandoned"), area, this.owner.world.world_seconds);
        py_mapping_pop(py_get(plan, "watched"), area, null, true);
        if (py_bool((py_get(plan, "objective") === area))) {
            py_set(plan, "objective", null);
        }
    }

    announce_order(leader: any, spoken: any, net_line: any) {
        // the leader says the order, and this side hears it across the map

        // ---------------------------------------------------------------------------
        if (py_bool((this.owner.world.player !== null))) {
            leader.ai.speak(spoken);
        }
        this.send_order_net(net_line);
    }

    area_is_ours(area: any) {
        // true when our faction holds the area and nobody is fighting for it
        let faction: any;

        // ---------------------------------------------------------------------------
        faction = this.owner.ai.squad.faction;
        if (py_bool(!(py_eq(area.faction, faction)))) {
            return false;
        }
        if (py_bool(area.is_contested)) {
            return false;
        }
        return true;
    }

    area_on_cooldown(area: any) {
        // true when this area was given up too recently to attack again
        let plan: any;
        let started: any;
        let tactical: any;
        let enemy: any;
        let elapsed: any;

        // ---------------------------------------------------------------------------
        plan = this.plan();
        started = py_mapping_get(py_get(plan, "abandoned"), area);
        if (py_bool((started === null))) {
            return false;
        }
        tactical = this.owner.ai.squad.faction_tactical;
        enemy = (((_t: any) => py_bool(_t) ? _t : (0))(tactical.get_area_enemy_count(area)));
        // the enemy left. it can be tried again
        if (py_bool((((_t: any) => py_bool(_t) ? ((enemy <= 0)) : _t)((area.is_contested === false))))) {
            py_mapping_pop(py_get(plan, "abandoned"), area, null, true);
            return false;
        }
        elapsed = (this.owner.world.world_seconds - started);
        if (py_bool((elapsed >= ABANDON_SECONDS))) {
            py_mapping_pop(py_get(plan, "abandoned"), area, null, true);
            return false;
        }
        return true;
    }

    choose_hold() {
        // stand the command group on the same rear area squads fall back to
        let fallback: any;
        let task_mem: any;
        let spawn: any;

        // ---------------------------------------------------------------------------
        fallback = py_mapping_get(this.plan(), "fallback");
        task_mem = py_get(this.owner.ai.memory, "task_command");
        if (py_bool((fallback !== null))) {
            py_set(task_mem, "hold_coords", copy(fallback.world_coords));
        } else {
            spawn = this.owner.ai.squad.faction_tactical.spawn_location;
            py_set(task_mem, "hold_coords", copy(spawn));
        }
    }

    claim_squad(squad: any, distance: any, control_distance: any) {
        // take an unclaimed squad when this commander is the closest in range

        // ---------------------------------------------------------------------------
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((distance > control_distance)))((distance === null))))) {
            return false;
        }
        if (py_bool(this.closer_commander(squad.squad_leader.world_coords, distance))) {
            return false;
        }
        squad.command_squad = this.owner.ai.squad;
        return true;
    }

    closer_commander(leader_coords: any, my_distance: any) {
        // true when another living field commander is closer to this leader
        let tactical: any;
        let squad: any;
        let commander: any;
        let distance: any;

        // ---------------------------------------------------------------------------
        tactical = this.owner.ai.squad.faction_tactical;
        for (squad of py_iter(tactical.squads)) {
            commander = squad.field_commander();
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((commander === this.owner)))((commander === null))))) {
                continue;
            }
            if (py_bool((commander.ai.blood_pressure < 1))) {
                continue;
            }
            distance = math_2d.get_distance(commander.world_coords, leader_coords);
            if (py_bool((distance > commander.ai.command_ai.command_range()))) {
                continue;
            }
            if (py_bool((distance < my_distance))) {
                return true;
            }
            // a tie goes to one commander so both do not claim the squad
            if (py_bool((((_t: any) => py_bool(_t) ? ((commander.name < this.owner.name)) : _t)(py_eq(distance, my_distance))))) {
                return true;
            }
        }
        return false;
    }

    command_radio() {
        // a radio this command group can transmit on, or None
        let member: any;
        let pickup: any;
        let crew: any;
        let role: any;
        let radio: any;

        // ---------------------------------------------------------------------------
        for (member of py_iter(this.owner.ai.squad.members)) {
            pickup = member.ai.large_pickup;
            if (py_bool((((_t: any) => py_bool(_t) ? (pickup.is_radio) : _t)((pickup !== null))))) {
                return pickup;
            }
            if (py_bool((member.ai.in_vehicle() === false))) {
                continue;
            }
            crew = py_mapping_get(member.ai.memory, "task_vehicle_crew");
            if (py_bool((crew === null))) {
                continue;
            }
            role = py_mapping_get(crew, "vehicle_role");
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((role.vehicle === null)))((role === null))))) {
                continue;
            }
            radio = role.vehicle.ai.radio;
            if (py_bool((radio === null))) {
                continue;
            }
            // the radio operator's set, or the one in the commander's vehicle
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((member === this.owner)))(role.is_radio_operator)))) {
                return radio;
            }
        }
        return null;
    }

    command_range() {
        // how far this commander can hold a squad

        // ---------------------------------------------------------------------------
        if (py_bool(this.has_command_radio())) {
            return RADIO_CONTROL_DISTANCE;
        }
        return CONTROL_DISTANCE;
    }

    cover_counts(squads: any) {
        // how many subordinate squads already have an order for each area
        let counts: any;
        let squad: any;
        let order: any;
        let area: any;

        // ---------------------------------------------------------------------------
        counts = new PyDict();
        for (squad of py_iter(squads)) {
            order = this.subordinate_order(squad);
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((order.world_area === null)))((order === null))))) {
                continue;
            }
            area = order.world_area;
            py_set(counts, area, (py_mapping_get(counts, area, 0) + 1));
        }
        return counts;
    }

    defenders_gone(area: any) {
        // true when friendlies were in the area and the latest count is zero
        let watch: any;
        let previous: any;
        let latest: any;

        // ---------------------------------------------------------------------------
        watch = py_mapping_get(py_get(this.plan(), "watched"), area);
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((py_len(py_get(watch, "samples")) < 2)))((watch === null))))) {
            return false;
        }
        previous = py_get(py_get(py_get(watch, "samples"), (-(2))), 1);
        latest = py_get(py_get(py_get(watch, "samples"), (-(1))), 1);
        if (py_bool((((_t: any) => py_bool(_t) ? ((latest <= 0)) : _t)((previous > 0))))) {
            return true;
        }
        return false;
    }

    desired_objective_squads(objective: any, controlled: any) {
        // how many squads to concentrate on the main objective
        let base: any;
        let tactical: any;
        let friendly: any;
        let enemy: any;

        // ---------------------------------------------------------------------------
        base = Math.min(3, Math.max(2, py_floordiv(py_len(controlled), 2)));
        tactical = this.owner.ai.squad.faction_tactical;
        friendly = (((_t: any) => py_bool(_t) ? _t : (0))(tactical.get_area_friendly_count(objective)));
        enemy = (((_t: any) => py_bool(_t) ? _t : (0))(tactical.get_area_enemy_count(objective)));
        if (py_bool((enemy > friendly))) {
            return Math.min(4, Math.max((base + 1), 2), Math.max(2, (py_len(controlled) - 1)));
        }
        return base;
    }

    ensure_memory() {
        // task_command memory, including the plan kept on this commander
        let task_name: any;
        let task_mem: any;

        // ---------------------------------------------------------------------------
        task_name = "task_command";
        if (py_bool(!(py_in(this.owner.ai.memory, task_name)))) {
            py_set(this.owner.ai.memory, task_name, {"last_think_time": (-(100)), "think_interval": 0, "hold_coords": null});
        }
        task_mem = py_get(this.owner.ai.memory, task_name);
        if (py_bool(!(py_in(task_mem, "plan")))) {
            py_set(task_mem, "plan", {"objective": null, "fallback": null, "watched": new PyDict(), "abandoned": new PyDict(), "strength": new PyDict()});
        }
        return task_mem;
    }

    fallback_area(objective: any) {
        // the uncontested friendly area closest to the faction spawn
        let tactical: any;
        let faction: any;
        let spawn: any;
        let best: any;
        let best_distance: any;
        let area: any;
        let distance: any;

        // ---------------------------------------------------------------------------
        tactical = this.owner.ai.squad.faction_tactical;
        faction = tactical.faction;
        spawn = tactical.spawn_location;
        best = null;
        best_distance = null;
        for (area of py_iter(this.owner.world.world_areas)) {
            if (py_bool((area === objective))) {
                continue;
            }
            if (py_bool(!(py_eq(area.faction, faction)))) {
                continue;
            }
            if (py_bool(area.is_contested)) {
                continue;
            }
            distance = math_2d.get_distance(spawn, area.world_coords);
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((distance < best_distance)))((best === null))))) {
                best = area;
                best_distance = distance;
            }
        }
        return best;
    }

    fight_is_lost(area: any, controlled: any) {
        // true when squads ordered here are in a fight that is going against us
        let committed: any;
        let watch: any;
        let elapsed: any;
        let samples: any;
        let earlier_friendly: any;
        let previous: any;
        let latest: any;
        let previous_bad: any;
        let latest_bad: any;
        let squad: any;
        let record: any;

        // ---------------------------------------------------------------------------
        committed = this.squads_ordered_to(controlled, area);
        if (py_bool(py_eq(py_len(committed), 0))) {
            return false;
        }
        watch = py_mapping_get(py_get(this.plan(), "watched"), area);
        if (py_bool((watch === null))) {
            return false;
        }
        elapsed = (this.owner.world.world_seconds - py_get(watch, "since"));
        if (py_bool((elapsed < SETTLE_SECONDS))) {
            return false;
        }
        samples = py_get(watch, "samples");
        if (py_bool((py_len(samples) < 2))) {
            return false;
        }
        earlier_friendly = null;
        if (py_bool((py_len(samples) >= 3))) {
            earlier_friendly = py_get(py_get(samples, (-(3))), 1);
        }
        previous = py_get(samples, (-(2)));
        latest = py_get(samples, (-(1)));
        previous_bad = this.reading_is_bad(py_get(previous, 1), py_get(previous, 2), earlier_friendly);
        latest_bad = this.reading_is_bad(py_get(latest, 1), py_get(latest, 2), py_get(previous, 1));
        if (py_bool((((_t: any) => py_bool(_t) ? (latest_bad) : _t)(previous_bad)))) {
            return true;
        }
        // a squad cut in half, with the enemy already ahead, is lost too
        if (py_bool((py_get(latest, 2) > py_get(latest, 1)))) {
            for (squad of py_iter(committed)) {
                record = py_mapping_get(py_get(this.plan(), "strength"), py_id(squad));
                if (py_bool((((_t: any) => py_bool(_t) ? _t : ((py_get(record, "area") !== area)))((record === null))))) {
                    continue;
                }
                if (py_bool((py_get(record, "count") <= 0))) {
                    continue;
                }
                if (py_bool(((py_len(squad.members) * 2) <= py_get(record, "count")))) {
                    return true;
                }
            }
        }
        return false;
    }

    has_command_radio() {
        // true when the command squad can give orders by radio
        let member: any;
        let pickup: any;
        let crew: any;
        let role: any;

        // ---------------------------------------------------------------------------
        for (member of py_iter(this.owner.ai.squad.members)) {
            pickup = member.ai.large_pickup;
            if (py_bool((((_t: any) => py_bool(_t) ? (pickup.is_radio) : _t)((pickup !== null))))) {
                return true;
            }
            if (py_bool((member.ai.in_vehicle() === false))) {
                continue;
            }
            crew = py_mapping_get(member.ai.memory, "task_vehicle_crew");
            if (py_bool((crew === null))) {
                continue;
            }
            role = py_mapping_get(crew, "vehicle_role");
            if (py_bool((role === null))) {
                continue;
            }
            // a command-squad man in the radio operator seat
            if (py_bool(role.is_radio_operator)) {
                return true;
            }
            // the commander riding in a vehicle that has a radio
            if (py_bool((((_t: any) => py_bool(_t) ? ((role.vehicle !== null)) : _t)((member === this.owner))))) {
                if (py_bool((role.vehicle.ai.radio !== null))) {
                    return true;
                }
            }
        }
        return false;
    }

    issue_objectives() {
        // concentrate squads on the plan's objective, then cover or reinforce priority areas
        let controlled: any;
        let priority: any;
        let counts: any;
        let issued: any;
        let target: any;
        let eligible: any;
        let squad: any;
        let reserve: any;
        let chosen: any;
        let old_order: any;
        let old_area: any;

        // ---------------------------------------------------------------------------
        controlled = this.owner.ai.squad.commanded_squads;
        if (py_bool(py_eq(py_len(controlled), 0))) {
            return;
        }
        priority = this.priority_areas();
        if (py_bool(py_eq(py_len(priority), 0))) {
            return;
        }

        counts = this.cover_counts(controlled);
        issued = 0;
        while (py_bool((issued < MAX_ORDERS_PER_THINK))) {
            target = this.pick_target(priority, counts, controlled);
            if (py_bool((target === null))) {
                break;
            }

            eligible = [];
            for (squad of py_iter(controlled)) {
                if (py_bool((this.subordinate_eligible(squad, priority, counts, target) === false))) {
                    continue;
                }
                eligible.push(squad);
            }
            if (py_bool(py_eq(py_len(eligible), 0))) {
                break;
            }

            // with several squads, the one closest to the commander stays back
            if (py_bool((((_t: any) => py_bool(_t) ? ((py_len(eligible) > 1)) : _t)((py_len(controlled) >= RESERVE_MIN_CONTROLLED))))) {
                reserve = this.nearest_squad(eligible, this.owner.world_coords);
                py_list_remove(eligible, reserve);
                if (py_bool(py_eq(py_len(eligible), 0))) {
                    break;
                }
            }

            chosen = this.nearest_squad(eligible, target.world_coords);
            old_order = this.subordinate_order(chosen);
            if (py_bool((((_t: any) => py_bool(_t) ? ((old_order.world_area !== null)) : _t)((old_order !== null))))) {
                old_area = old_order.world_area;
                py_set(counts, old_area, Math.max(0, (py_mapping_get(counts, old_area, 0) - 1)));
            }
            py_set(counts, target, (py_mapping_get(counts, target, 0) + 1));

            this.write_defend(chosen, target);
            issued += 1;
        }
    }

    keep_hold_position() {
        // walk the command group to its hold when it has drifted off
        let hold: any;
        let distance: any;

        // ---------------------------------------------------------------------------
        if (py_bool(this.owner.ai.in_vehicle())) {
            return;
        }
        hold = py_mapping_get(py_get(this.owner.ai.memory, "task_command"), "hold_coords");
        if (py_bool((hold === null))) {
            return;
        }
        distance = math_2d.get_distance(this.owner.world_coords, hold);
        if (py_bool((distance > HOLD_DISTANCE))) {
            this.owner.ai.switch_task_move_to_location(hold, null);
        }
    }

    leader_distance(squad: any) {
        // distance from this commander to the squad leader, or None
        let leader: any;

        // ---------------------------------------------------------------------------
        leader = squad.squad_leader;
        if (py_bool((leader === null))) {
            return null;
        }
        if (py_bool((leader.ai.blood_pressure < 1))) {
            return null;
        }
        return math_2d.get_distance(this.owner.world_coords, leader.world_coords);
    }

    maybe_think() {
        // slow think. claim nearby squads, then follow or abandon the plan
        let task_mem: any;
        let elapsed: any;
        let controlled: any;

        // ---------------------------------------------------------------------------
        if (py_bool((this.owner.ai.is_field_commander === false))) {
            return;
        }

        task_mem = this.ensure_memory();
        elapsed = (this.owner.world.world_seconds - py_get(task_mem, "last_think_time"));
        if (py_bool((((_t: any) => py_bool(_t) ? ((elapsed < py_get(task_mem, "think_interval"))) : _t)((py_get(task_mem, "think_interval") > 0))))) {
            return;
        }

        py_set(task_mem, "last_think_time", this.owner.world.world_seconds);
        py_set(task_mem, "think_interval", random.uniform(15, 30));

        controlled = this.refresh_controlled_squads();
        this.sample_plan(controlled);
        this.recall_lost_fights(controlled);
        this.revise_plan();
        this.issue_objectives();
        this.choose_hold();
    }

    nearest_squad(squads: any, coords: any) {
        // the squad whose leader is closest to coords
        let chosen: any;
        let chosen_distance: any;
        let squad: any;
        let distance: any;

        // ---------------------------------------------------------------------------
        chosen = py_get(squads, 0);
        chosen_distance = math_2d.get_distance(chosen.squad_leader.world_coords, coords);
        for (squad of py_iter(py_slice(squads, 1, null))) {
            distance = math_2d.get_distance(squad.squad_leader.world_coords, coords);
            if (py_bool((distance < chosen_distance))) {
                chosen = squad;
                chosen_distance = distance;
            }
        }
        return chosen;
    }

    pick_objective() {
        // the contested or hostile area this commander will try to win
        let tactical: any;
        let choices: any;
        let area: any;

        // ---------------------------------------------------------------------------
        tactical = this.owner.ai.squad.faction_tactical;
        choices = [];
        for (area of py_iter(this.priority_areas())) {
            if (py_bool(this.area_on_cooldown(area))) {
                continue;
            }
            choices.push(area);
        }
        if (py_bool(py_eq(py_len(choices), 0))) {
            return null;
        }
        py_sort_inplace(choices, (area) => ([(py_bool(area.is_contested) ? (0) : (1)), (-((((_t: any) => py_bool(_t) ? _t : (0))(tactical.get_area_enemy_count(area)))))]), false);
        return py_get(choices, 0);
    }

    pick_target(priority: any, counts: any, controlled: any) {
        // next priority area needing squads: objective push, uncovered, or outnumbered
        let plan: any;
        let objective: any;
        let uncovered: any;
        let tactical: any;
        let outnumbered: any;
        let area: any;
        let friendly: any;
        let enemy: any;

        // ---------------------------------------------------------------------------
        plan = this.plan();
        objective = py_get(plan, "objective");
        if (py_bool((((_t: any) => py_bool(_t) ? ((this.area_on_cooldown(objective) === false)) : _t)((((_t: any) => py_bool(_t) ? (py_in(priority, objective)) : _t)((objective !== null))))))) {
            if (py_bool((py_mapping_get(counts, objective, 0) < this.desired_objective_squads(objective, controlled)))) {
                return objective;
            }
        }

        uncovered = this.pick_uncovered(priority, counts, objective);
        if (py_bool((uncovered !== null))) {
            return uncovered;
        }

        // reinforce another contested area where we are outnumbered
        tactical = this.owner.ai.squad.faction_tactical;
        outnumbered = [];
        for (area of py_iter(priority)) {
            if (py_bool((area.is_contested === false))) {
                continue;
            }
            if (py_bool(this.area_on_cooldown(area))) {
                continue;
            }
            if (py_bool((py_mapping_get(counts, area, 0) >= 2))) {
                continue;
            }
            friendly = (((_t: any) => py_bool(_t) ? _t : (0))(tactical.get_area_friendly_count(area)));
            enemy = (((_t: any) => py_bool(_t) ? _t : (0))(tactical.get_area_enemy_count(area)));
            if (py_bool((enemy > friendly))) {
                outnumbered.push([(enemy - friendly), area]);
            }
        }
        if (py_bool((py_len(outnumbered) > 0))) {
            py_sort_inplace(outnumbered, (item) => ((-(py_get(item, 0)))), false);
            return py_get(py_get(outnumbered, 0), 1);
        }

        return null;
    }

    pick_uncovered(priority: any, counts: any, objective: any) {
        // an uncovered priority area, preferring the plan objective
        let tactical: any;
        let uncovered: any;
        let area: any;

        // ---------------------------------------------------------------------------
        tactical = this.owner.ai.squad.faction_tactical;
        uncovered = [];
        for (area of py_iter(priority)) {
            if (py_bool((py_mapping_get(counts, area, 0) > 0))) {
                continue;
            }
            if (py_bool(this.area_on_cooldown(area))) {
                continue;
            }
            uncovered.push(area);
        }
        if (py_bool(py_eq(py_len(uncovered), 0))) {
            return null;
        }
        py_sort_inplace(uncovered, (area) => ([(py_bool((area === objective)) ? (0) : (1)), (py_bool(area.is_contested) ? (0) : (1)), (-((((_t: any) => py_bool(_t) ? _t : (0))(tactical.get_area_enemy_count(area)))))]), false);
        return py_get(uncovered, 0);
    }

    plan() {
        // the plan dict stored on this commander's task memory

        // ---------------------------------------------------------------------------
        return py_get(this.ensure_memory(), "plan");
    }

    priority_areas() {
        // contested areas, then areas held by a hostile faction
        let tactical: any;
        let areas: any;
        let area: any;

        // ---------------------------------------------------------------------------
        tactical = this.owner.ai.squad.faction_tactical;
        areas = [];
        for (area of py_iter(this.owner.world.world_areas)) {
            if (py_bool(area.is_contested)) {
                areas.push(area);
            } else if (py_bool(py_in(tactical.hostile_factions, area.faction))) {
                areas.push(area);
            }
        }
        return areas;
    }

    pull_back(controlled: any, area: any) {
        // order squads on this area to move to the rear rally point
        let fallback: any;
        let tactical: any;
        let dest_name: any;
        let dest_coords: any;
        let use_area_locations: any;
        let ordered: any;
        let squad: any;
        let leader: any;
        let order: any;

        // ---------------------------------------------------------------------------
        fallback = py_mapping_get(this.plan(), "fallback");
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((fallback === area)))((fallback === null))))) {
            tactical = this.owner.ai.squad.faction_tactical;
            dest_name = "the rear";
            dest_coords = copy(tactical.spawn_location);
            use_area_locations = false;
        } else {
            dest_name = fallback.name;
            dest_coords = null;
            use_area_locations = true;
        }

        ordered = false;
        for (squad of py_iter(this.squads_ordered_to(controlled, area))) {
            leader = squad.squad_leader;
            if (py_bool((leader === null))) {
                continue;
            }
            if (py_bool(use_area_locations)) {
                dest_coords = copy(fallback.get_location());
            }
            order = new TacticalOrder();
            order.order_move_to_location = true;
            order.world_coords = copy(dest_coords);
            order.order_text = `fall back to ${py_str(dest_name)}`;
            order.is_retreat = true;
            leader.ai.give_squad_order(order);
            this.release_squad(squad, order.world_coords);
            squad.last_command_order_time = this.owner.world.world_seconds;
            this.owner.ai.add_journal_entry(`Ordered ${py_str(leader.name)} to fall back from ${py_str(area.name)} to ${py_str(dest_name)}`);
            leader.ai.add_journal_entry(`Order from ${py_str(this.owner.name)}: fall back to ${py_str(dest_name)}`);
            this.announce_order(leader, `Order from ${py_str(this.owner.name)}: fall back to ${py_str(dest_name)}`, `${py_str(this.owner.name)} to ${py_str(leader.name)}'s squad: fall back from ${py_str(area.name)} to ${py_str(dest_name)}`);
            this.owner.ai.speak(`${py_str(leader.name)}, fall back to ${py_str(dest_name)}`);
            ordered = true;
        }

        if (py_bool((ordered === false))) {
            this.owner.ai.add_journal_entry(`Gave up ${py_str(area.name)}`);
        }
        this.abandon_area(area);
    }

    reading_is_bad(friendly: any, enemy: any, earlier_friendly: any) {
        // true when this one count says the fight is going against us

        // ---------------------------------------------------------------------------
        if (py_bool((friendly <= 0))) {
            return false;
        }
        if (py_bool((enemy >= (friendly * LOST_OUTNUMBER)))) {
            return true;
        }
        if (py_bool((earlier_friendly === null))) {
            return false;
        }
        if (py_bool((((_t: any) => py_bool(_t) ? ((friendly < earlier_friendly)) : _t)((enemy > friendly))))) {
            return true;
        }
        return false;
    }

    recall_lost_fights(controlled: any) {
        // pull squads off every area this commander has lost
        let objective: any;
        let areas: any;
        let squad: any;
        let order: any;
        let area: any;

        // ---------------------------------------------------------------------------
        objective = py_mapping_get(this.plan(), "objective");
        py_set(this.plan(), "fallback", this.fallback_area(objective));

        areas = [];
        for (squad of py_iter(controlled)) {
            order = this.subordinate_order(squad);
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((order.world_area === null)))((order === null))))) {
                continue;
            }
            area = order.world_area;
            if (py_bool(py_in(areas, area))) {
                continue;
            }
            if (py_bool((((_t: any) => py_bool(_t) ? _t : (this.defenders_gone(area)))(this.fight_is_lost(area, controlled))))) {
                areas.push(area);
            }
        }
        for (area of py_iter(areas)) {
            this.pull_back(controlled, area);
        }
    }

    redirect_squad_vehicles(squad: any, destination: any) {
        // pivot squad vehicles currently driving elsewhere to the new destination
        let seen_vehicles: any;
        let member: any;
        let crew: any;
        let role: any;
        let vehicle: any;
        let busy: any;
        let vrole: any;
        let vmem: any;
        let vorder: any;
        let new_order: any;

        // ---------------------------------------------------------------------------
        seen_vehicles = [];
        for (member of py_iter(squad.members)) {
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((member.ai.blood_pressure < 1)))(member.is_player)))) {
                continue;
            }
            if (py_bool((member.ai.in_vehicle() === false))) {
                continue;
            }
            crew = py_mapping_get(member.ai.memory, "task_vehicle_crew");
            if (py_bool((crew === null))) {
                continue;
            }
            role = py_mapping_get(crew, "vehicle_role");
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((role.vehicle === null)))((role === null))))) {
                continue;
            }
            vehicle = role.vehicle;
            if (py_bool(py_in(seen_vehicles, vehicle))) {
                continue;
            }
            seen_vehicles.push(vehicle);

            // do not override a player crew, an active retreat, or combat close-with
            busy = false;
            for (vrole of py_iter(vehicle.ai.vehicle_crew)) {
                if (py_bool(!(py_bool(vrole.role_occupied)))) {
                    continue;
                }
                if (py_bool(vrole.human.is_player)) {
                    busy = true;
                    break;
                }
                vmem = py_mapping_get(vrole.human.ai.memory, "task_vehicle_crew");
                if (py_bool((vmem === null))) {
                    continue;
                }
                vorder = py_mapping_get(vmem, "vehicle_order");
                if (py_bool((((_t: any) => py_bool(_t) ? ((((_t: any) => py_bool(_t) ? _t : (vorder.order_close_with_enemy))(vorder.is_retreat))) : _t)((vorder !== null))))) {
                    busy = true;
                    break;
                }
            }
            if (py_bool(busy)) {
                continue;
            }

            // clear stale drive orders so the driver adopts the new destination immediately
            for (vrole of py_iter(vehicle.ai.vehicle_crew)) {
                if (py_bool(!(py_bool(vrole.role_occupied)))) {
                    continue;
                }
                vmem = py_mapping_get(vrole.human.ai.memory, "task_vehicle_crew");
                if (py_bool((vmem !== null))) {
                    vorder = py_mapping_get(vmem, "vehicle_order");
                    if (py_bool((((_t: any) => py_bool(_t) ? (vorder.order_drive_to_coords) : _t)((vorder !== null))))) {
                        py_set(vmem, "vehicle_order", null);
                    }
                }
            }

            new_order = new VehicleOrder();
            new_order.order_drive_to_coords = true;
            new_order.world_coords = copy(destination);
            if (py_bool(vehicle.ai.is_transport)) {
                new_order.exit_vehicle_when_finished = true;
            }
            py_set(crew, "vehicle_order", new_order);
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
        let my_squad: any;
        let tactical: any;
        let control_distance: any;
        let controlled: any;
        let squad: any;
        let other: any;
        let distance: any;

        // ---------------------------------------------------------------------------
        my_squad = this.owner.ai.squad;
        tactical = my_squad.faction_tactical;
        control_distance = this.command_range();
        controlled = [];
        for (squad of py_iter(tactical.squads)) {
            if (py_bool((squad === my_squad))) {
                continue;
            }
            if (py_bool(py_eq(py_len(squad.members), 0))) {
                if (py_bool((squad.command_squad === my_squad))) {
                    squad.command_squad = null;
                }
                continue;
            }
            if (py_bool((squad.field_commander() !== null))) {
                continue;
            }
            if (py_bool(this.squad_has_player(squad))) {
                if (py_bool((squad.command_squad === my_squad))) {
                    squad.command_squad = null;
                }
                continue;
            }

            // a dead commander's claim should not keep the squad out of the war
            other = squad.command_squad;
            if (py_bool((((_t: any) => py_bool(_t) ? ((other !== my_squad)) : _t)((other !== null))))) {
                if (py_bool((other.field_commander() === null))) {
                    squad.command_squad = null;
                } else {
                    continue;
                }
            }

            distance = this.leader_distance(squad);
            if (py_bool((squad.command_squad === my_squad))) {
                if (py_bool((distance === null))) {
                    controlled.push(squad);
                    continue;
                }
                if (py_bool((distance > control_distance))) {
                    squad.command_squad = null;
                    continue;
                }
                controlled.push(squad);
                continue;
            }

            if (py_bool(this.claim_squad(squad, distance, control_distance))) {
                controlled.push(squad);
            }
        }

        my_squad.commanded_squads = controlled;
        return controlled;
    }

    release_squad(squad: any, dest_coords: any) {
        // pull every living squad member out of combat onto the fallback move
        let seen_vehicles: any;
        let member: any;
        let crew: any;
        let role: any;
        let vehicle: any;
        let vrole: any;
        let vmem: any;
        let vehicle_order: any;

        // ---------------------------------------------------------------------------
        seen_vehicles = [];
        for (member of py_iter(squad.members)) {
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((member.ai.blood_pressure < 1)))(member.is_player)))) {
                continue;
            }
            if (py_bool(member.ai.in_vehicle())) {
                crew = py_mapping_get(member.ai.memory, "task_vehicle_crew");
                if (py_bool((crew === null))) {
                    continue;
                }
                role = py_mapping_get(crew, "vehicle_role");
                if (py_bool((((_t: any) => py_bool(_t) ? _t : ((role.vehicle === null)))((role === null))))) {
                    continue;
                }
                vehicle = role.vehicle;
                if (py_bool(py_in(seen_vehicles, vehicle))) {
                    continue;
                }
                seen_vehicles.push(vehicle);
                // clear any non-retreat orders on this vehicle's crew
                for (vrole of py_iter(vehicle.ai.vehicle_crew)) {
                    if (py_bool(!(py_bool(vrole.role_occupied)))) {
                        continue;
                    }
                    vmem = py_mapping_get(vrole.human.ai.memory, "task_vehicle_crew");
                    if (py_bool((vmem !== null))) {
                        py_set(vmem, "vehicle_order", null);
                    }
                }
                // is_retreat is kept by the driver ahead of a close-with order
                vehicle_order = new VehicleOrder();
                vehicle_order.order_drive_to_coords = true;
                vehicle_order.world_coords = copy(dest_coords);
                vehicle_order.is_retreat = true;
                py_set(crew, "vehicle_order", vehicle_order);
                continue;
            }

            if (py_bool(py_eq(py_mapping_get(member.ai.memory, "current_task"), "task_exit_vehicle"))) {
                continue;
            }
            py_mapping_pop(member.ai.memory, "task_engage_enemy", null, true);
            member.ai.switch_task_move_to_location(dest_coords, null, true);
        }
    }

    revise_plan() {
        // keep one objective, and a rear area to fall back to
        let plan: any;
        let objective: any;
        let still_there: any;

        // ---------------------------------------------------------------------------
        plan = this.plan();
        objective = py_get(plan, "objective");
        if (py_bool((objective !== null))) {
            still_there = py_in(this.owner.world.world_areas, objective);
            if (py_bool((((_t: any) => py_bool(_t) ? _t : (this.area_is_ours(objective)))((still_there === false))))) {
                py_mapping_pop(py_get(plan, "watched"), objective, null, true);
                py_set(plan, "objective", null);
            } else if (py_bool(this.area_on_cooldown(objective))) {
                py_set(plan, "objective", null);
            }
        }
        if (py_bool((py_get(plan, "objective") === null))) {
            py_set(plan, "objective", this.pick_objective());
        }
        py_set(plan, "fallback", this.fallback_area(py_get(plan, "objective")));
    }

    sample_plan(controlled: any) {
        // record friendly and enemy counts for areas our squads are ordered to
        let plan: any;
        let tactical: any;
        let now: any;
        let areas: any;
        let squad: any;
        let order: any;
        let record: any;
        let seen: any;
        let area: any;
        let friendly: any;
        let enemy: any;
        let watch: any;
        let living: any;
        let key: any;

        // ---------------------------------------------------------------------------
        plan = this.plan();
        tactical = this.owner.ai.squad.faction_tactical;
        now = this.owner.world.world_seconds;
        areas = [];
        if (py_bool((py_get(plan, "objective") !== null))) {
            areas.push(py_get(plan, "objective"));
        }
        for (squad of py_iter(controlled)) {
            order = this.subordinate_order(squad);
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((order.world_area === null)))((order === null))))) {
                continue;
            }
            if (py_bool(!(py_in(areas, order.world_area)))) {
                areas.push(order.world_area);
            }
            record = py_mapping_get(py_get(plan, "strength"), py_id(squad));
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((py_get(record, "area") !== order.world_area)))((record === null))))) {
                py_set(py_get(plan, "strength"), py_id(squad), {"area": order.world_area, "count": py_len(squad.members)});
            }
        }

        seen = [];
        for (area of py_iter(areas)) {
            seen.push(area);
            friendly = (((_t: any) => py_bool(_t) ? _t : (0))(tactical.get_area_friendly_count(area)));
            enemy = (((_t: any) => py_bool(_t) ? _t : (0))(tactical.get_area_enemy_count(area)));
            watch = py_mapping_get(py_get(plan, "watched"), area);
            if (py_bool((watch === null))) {
                watch = {"since": now, "samples": []};
                py_set(py_get(plan, "watched"), area, watch);
            }
            py_get(watch, "samples").push([now, friendly, enemy]);
            if (py_bool((py_len(py_get(watch, "samples")) > 4))) {
                py_del(py_get(watch, "samples"), 0);
            }
        }

        for (area of py_iter(py_list(py_keys(py_get(plan, "watched"))))) {
            if (py_bool(!(py_in(seen, area)))) {
                py_mapping_pop(py_get(plan, "watched"), area, null, true);
            }
        }

        living = [];
        for (squad of py_iter(controlled)) {
            living.push(py_id(squad));
        }
        for (key of py_iter(py_list(py_keys(py_get(plan, "strength"))))) {
            if (py_bool(!(py_in(living, key)))) {
                py_mapping_pop(py_get(plan, "strength"), key, null, true);
            }
        }
    }

    send_order_net(line: any) {
        // print an order for this faction's player, and transmit it if we can.
        //
        //         the player hears his own side anywhere on the map. another faction
        //         hears it only by standing near a set that is actually in the world.
        //         
        let shown: any;
        let player: any;
        let radio: any;
        let tactical: any;
        let frequency: any;

        // ---------------------------------------------------------------------------
        shown = ("[radio] " + line);
        player = this.owner.world.player;
        if (py_bool((((_t: any) => py_bool(_t) ? ((player.ai.squad !== null)) : _t)((player !== null))))) {
            if (py_bool(py_eq(player.ai.squad.faction, this.owner.ai.squad.faction))) {
                if (py_bool(!(py_in(this.owner.world.text_queue, shown)))) {
                    this.owner.world.text_queue.splice(0, 0, shown);
                }
            }
        }

        radio = this.command_radio();
        tactical = this.owner.ai.squad.faction_tactical;
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((tactical === null)))((radio === null))))) {
            return;
        }
        frequency = tactical.radio_frequency;
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (!(py_eq(radio.ai.current_frequency, frequency))))((radio.ai.power_on === false))))) {
            radio.ai.current_frequency = frequency;
            radio.ai.turn_power_on();
        }
        radio.ai.send_message(line);
    }

    squad_has_player(squad: any) {
        // true when the player is in this squad
        let member: any;

        // ---------------------------------------------------------------------------
        for (member of py_iter(squad.members)) {
            if (py_bool(member.is_player)) {
                return true;
            }
        }
        return false;
    }

    squads_ordered_to(squads: any, area: any) {
        // controlled squads whose current order points at this area
        let found: any;
        let squad: any;
        let order: any;

        // ---------------------------------------------------------------------------
        found = [];
        for (squad of py_iter(squads)) {
            order = this.subordinate_order(squad);
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((order.world_area === null)))((order === null))))) {
                continue;
            }
            if (py_bool((order.world_area === area))) {
                found.push(squad);
            }
        }
        return found;
    }

    subordinate_eligible(squad: any, priority: any, counts: any = null, target: any = null) {
        // true when this squad can take a new attack order
        let leader: any;
        let member: any;
        let since: any;
        let order: any;
        let objective: any;
        let dist_to_area: any;

        // ---------------------------------------------------------------------------
        leader = squad.squad_leader;
        if (py_bool((leader === null))) {
            return false;
        }
        for (member of py_iter(squad.members)) {
            if (py_bool(member.is_player)) {
                return false;
            }
        }
        if (py_bool((leader.ai.blood_pressure < 1))) {
            return false;
        }
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (leader.ai.vehicle_targets))(leader.ai.human_targets)))) {
            return false;
        }
        if (py_bool(py_eq(py_mapping_get(leader.ai.memory, "current_task"), "task_engage_enemy"))) {
            return false;
        }
        if (py_bool((squad.last_command_order_time > 0))) {
            since = (this.owner.world.world_seconds - squad.last_command_order_time);
            if (py_bool((since < RETASK_SECONDS))) {
                return false;
            }
        }

        order = this.subordinate_order(squad);
        if (py_bool((order === null))) {
            return true;
        }
        if (py_bool(order.is_retreat)) {
            return false;
        }
        if (py_bool((((_t: any) => py_bool(_t) ? ((order.world_area === target)) : _t)((target !== null))))) {
            return false;
        }

        // squads on a quiet area or random move can be redirected right away
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (!(py_in(priority, order.world_area))))((order.world_area === null))))) {
            return true;
        }

        // keep squads already assigned to the main objective
        objective = py_mapping_get(this.plan(), "objective");
        if (py_bool((order.world_area === objective))) {
            return false;
        }

        // only redirect off another priority area to reinforce the main objective,
        // and only when that area has spare squads and this squad hasn't arrived there
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((target !== objective)))((target === null))))) {
            return false;
        }
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((py_mapping_get(counts, order.world_area, 0) <= 1)))((counts === null))))) {
            return false;
        }
        dist_to_area = math_2d.get_distance(leader.world_coords, order.world_area.world_coords);
        if (py_bool((dist_to_area <= order.world_area.size))) {
            return false;
        }
        return true;
    }

    subordinate_order(squad: any) {
        // the squad leader's current tactical order, or None
        let leader: any;
        let task_mem: any;
        let orders: any;

        // ---------------------------------------------------------------------------
        leader = squad.squad_leader;
        if (py_bool((leader === null))) {
            return null;
        }
        task_mem = py_mapping_get(leader.ai.memory, "task_squad_leader");
        if (py_bool((task_mem === null))) {
            return null;
        }
        orders = py_mapping_get(task_mem, "orders");
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (py_eq(py_len(orders), 0)))((orders === null))))) {
            return null;
        }
        return py_get(orders, 0);
    }

    update_task_command() {
        // command group task. assigns objectives, then yields to general think

        // ---------------------------------------------------------------------------
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((this.owner.ai.is_field_commander === false)))(this.owner.ai.is_civilian)))) {
            this.owner.ai.switch_task_think();
            return;
        }

        this.maybe_think();
        this.keep_hold_position();

        // still on this task: go fight, scavenge, and heal like any other soldier
        if (py_bool(py_eq(py_mapping_get(this.owner.ai.memory, "current_task"), "task_command"))) {
            this.owner.ai.switch_task_think();
        }
    }

    write_defend(squad: any, area: any) {
        // defend order for one squad, aimed at a free point in the area
        let tactical: any;
        let destination: any;
        let order: any;
        let leader: any;

        // ---------------------------------------------------------------------------
        tactical = this.owner.ai.squad.faction_tactical;
        destination = copy(area.get_location());
        order = new TacticalOrder();
        order.order_defend_area = true;
        order.world_area = area;
        order.world_coords = destination;
        order.threat_direction = tactical.get_threat_direction(destination);
        order.order_text = `defend ${py_str(area.name)}`;

        leader = squad.squad_leader;
        leader.ai.give_squad_order(order);
        this.redirect_squad_vehicles(squad, destination);
        squad.last_command_order_time = this.owner.world.world_seconds;
        this.owner.ai.add_journal_entry(`Ordered ${py_str(leader.name)} to defend ${py_str(area.name)}`);
        leader.ai.add_journal_entry(`Order from ${py_str(this.owner.name)}: defend ${py_str(area.name)}`);
        this.announce_order(leader, `Order from ${py_str(this.owner.name)}: defend ${py_str(area.name)}`, `${py_str(this.owner.name)} to ${py_str(leader.name)}'s squad: defend ${py_str(area.name)}`);
        this.owner.ai.speak(`${py_str(leader.name)}, defend ${py_str(area.name)}`);
    }

}
