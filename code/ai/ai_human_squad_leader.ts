/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : squad leader specific ai logic extracted from ai_human.py
 */

import { py_any, py_bool, py_eq, py_get, py_in, py_iter, py_len, py_list_remove, py_mapping_get, py_set, py_str } from "../ts_compat/py_runtime.js";

import * as random from "../ts_compat/random.js";
import { copy, deepcopy } from "../ts_compat/copy.js";
import * as math_2d from "../engine/math_2d.js";
import { VehicleOrder } from "../engine/vehicle_order.js";
import { TacticalOrder } from "../engine/tactical_order.js";

// import built in modules

// import custom packages

export class AIHumanSquadLeader {
    owner: any;

    constructor(owner: any) {
        this.owner = owner;
    }

    review_orders() {
        // review tactical orders return true if a action was taken
        let close_distance: any;
        let task_mem: any;
        let orders: any;
        let order: any;
        let distance: any;
        let vehicle_order: any;
        let building: any;
        let bdist: any;
        let cover_dist: any;
        let recent_fire: any;

        // ---------------------------------------------------------------------------
        close_distance = 300;

        // note this can be called from inside a vehicle or from on foot
        // vehicle crew calls this for whoever is squad.squad_leader, which
        // does not guarantee task_squad_leader memory exists (civilians never
        // get switch_task_squad_leader)
        if (py_bool(this.owner.ai.is_civilian)) {
            return false;
        }
        task_mem = py_mapping_get(this.owner.ai.memory, "task_squad_leader");
        if (py_bool((task_mem === null))) {
            return false;
        }

        // this is a list of TacticalOrder objects
        orders = py_get(task_mem, "orders");

        if (py_bool(py_eq(py_len(orders), 0))) {
            this.tactical_decision();
            return false;
        }

        order = py_get(orders, 0);

        if (py_bool(order.order_defend_area)) {
            distance = math_2d.get_distance(this.owner.world_coords, order.world_coords);
            if (py_bool((distance > close_distance))) {
                if (py_bool(this.owner.ai.in_vehicle())) {
                    vehicle_order = new VehicleOrder();
                    vehicle_order.order_drive_to_coords = true;
                    vehicle_order.world_coords = copy(order.world_coords);
                    if (py_bool(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle.ai.is_transport)) {
                        vehicle_order.exit_vehicle_when_finished = true;
                    }

                    // the driver will grab this when out of orders
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order", vehicle_order);
                    return true;
                }
                // we must be on foot
                this.owner.ai.switch_task_move_to_location(order.world_coords, null);
                return true;
            } else {
                if (py_bool(order.world_area.is_contested)) {
                    order.was_contested = true;
                } else if (py_bool(order.was_contested)) {
                    py_list_remove(orders, order);
                }
                // else: area has never been contested, keep defending

                // building awareness: seek closest building for cover when defending
                // or when there has been recent gunfire in this grid square
                building = this.owner.ai.closest_building;
                if (py_bool((building !== null))) {
                    bdist = math_2d.get_distance(this.owner.world_coords, building.world_coords);
                    cover_dist = (building.collision_radius * 0.5);
                    if (py_bool((bdist > cover_dist))) {
                        recent_fire = ((this.owner.grid_square.last_gun_fired + 30) > this.owner.world.world_seconds);
                        if (py_bool((((_t: any) => py_bool(_t) ? _t : (recent_fire))(order.order_defend_area)))) {
                            if (py_bool(!(py_bool(this.owner.ai.in_vehicle())))) {
                                this.owner.ai.switch_task_move_to_location(building.world_coords, null);
                                return true;
                            }
                        }
                    }
                }
                return false;
            }
        }
        if (py_bool(order.order_move_to_location)) {
            distance = math_2d.get_distance(this.owner.world_coords, order.world_coords);
            if (py_bool((distance > close_distance))) {
                if (py_bool(this.owner.ai.in_vehicle())) {
                    vehicle_order = new VehicleOrder();
                    vehicle_order.order_drive_to_coords = true;
                    vehicle_order.world_coords = copy(order.world_coords);
                    vehicle_order.is_retreat = order.is_retreat;
                    if (py_bool(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle.ai.is_transport)) {
                        vehicle_order.exit_vehicle_when_finished = true;
                    }

                    // the driver will grab this when out of orders
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order", vehicle_order);
                    return true;
                }
                // we must be on foot
                this.owner.ai.switch_task_move_to_location(order.world_coords, null, order.is_retreat);
                return true;
            } else {
                py_list_remove(orders, order);
                return false;
            }
        }

        // default
        return false;
    }

    tactical_decision() {
        // the squad leader makes a tactical decision and generates a new order
        let friendly_area: any;
        let area: any;
        let tactical_order: any;
        let command_ai: any;
        let command_squad: any;
        let commander: any;
        let objective: any;
        let contested_area: any;
        let candidate_areas: any;
        let random_area: any;

        // ---------------------------------------------------------------------------
        if (py_bool((py_len((this.owner.ai.human_targets + this.owner.ai.vehicle_targets)) > 0))) {
            if (py_bool((py_len(this.owner.ai.vehicle_targets) > py_len(this.owner.ai.squad.vehicles)))) {
                friendly_area = null;
                for (area of py_iter(this.owner.world.world_areas)) {
                    if (py_bool(py_eq(area.faction, this.owner.ai.squad.faction))) {
                        friendly_area = area;
                        break;
                    }
                }
                if (py_bool((friendly_area !== null))) {
                    tactical_order = new TacticalOrder();
                    tactical_order.order_move_to_location = true;
                    tactical_order.world_coords = copy(friendly_area.get_location());
                    py_get(py_get(this.owner.ai.memory, "task_squad_leader"), "orders").push(tactical_order);

                    this.owner.ai.add_journal_entry(`Ordered squad to fall back to ${py_str(friendly_area.name)}`);
                    this.owner.ai.speak(`Squad fall back to ${py_str(friendly_area.name)}!`);

                    return;
                }
            }

            // default - stay and fight. do we need a order here ?
            return;
        }

        // respect a living field commander's objective and abandoned areas so
        // idle or newly retreated squads don't wander back into a lost fight
        command_ai = null;
        command_squad = this.owner.ai.squad.command_squad;
        if (py_bool((command_squad !== null))) {
            commander = command_squad.field_commander();
            if (py_bool((commander !== null))) {
                command_ai = commander.ai.command_ai;
            }
        }

        if (py_bool((command_ai !== null))) {
            objective = py_mapping_get(command_ai.plan(), "objective");
            if (py_bool((((_t: any) => py_bool(_t) ? ((command_ai.area_on_cooldown(objective) === false)) : _t)((((_t: any) => py_bool(_t) ? ((command_ai.area_is_ours(objective) === false)) : _t)((((_t: any) => py_bool(_t) ? (py_in(this.owner.world.world_areas, objective)) : _t)((objective !== null))))))))) {
                tactical_order = new TacticalOrder();
                tactical_order.order_defend_area = true;
                tactical_order.world_coords = copy(objective.get_location());
                tactical_order.world_area = objective;
                py_get(py_get(this.owner.ai.memory, "task_squad_leader"), "orders").push(tactical_order);
                this.owner.ai.add_journal_entry(`Ordered squad to defend ${py_str(objective.name)}`);
                return;
            }
        }

        // - defend a contested area -
        contested_area = null;
        for (area of py_iter(this.owner.world.world_areas)) {
            if (py_bool(area.is_contested)) {
                if (py_bool((((_t: any) => py_bool(_t) ? (command_ai.area_on_cooldown(area)) : _t)((command_ai !== null))))) {
                    continue;
                }
                contested_area = area;
                break;
            }
        }
        if (py_bool((contested_area !== null))) {
            tactical_order = new TacticalOrder();
            tactical_order.order_defend_area = true;
            tactical_order.world_coords = copy(contested_area.get_location());
            tactical_order.world_area = contested_area;
            py_get(py_get(this.owner.ai.memory, "task_squad_leader"), "orders").push(tactical_order);
            this.owner.ai.add_journal_entry(`Ordered squad to defend ${py_str(contested_area.name)}`);
            return;
        }

        // - move to a random area -
        candidate_areas = this.owner.world.world_areas;
        if (py_bool((command_ai !== null))) {
            candidate_areas = py_iter(this.owner.world.world_areas).filter((area) => (py_bool((command_ai.area_on_cooldown(area) === false)))).map((area) => (area));
        }
        if (py_bool(py_eq(py_len(candidate_areas), 0))) {
            return;
        }
        random_area = random.choice(candidate_areas);
        tactical_order = new TacticalOrder();
        tactical_order.order_move_to_location = true;
        tactical_order.world_coords = copy(random_area.get_location());
        py_get(py_get(this.owner.ai.memory, "task_squad_leader"), "orders").push(tactical_order);
        this.owner.ai.add_journal_entry(`Ordered squad to move to ${py_str(random_area.name)}`);
        return;
    }

    think_fast() {
        let building: any;
        let orders: any;
        let has_defend_order: any;
        let recent_fire: any;
        let bdist: any;
        let cover_dist: any;

        // ---------------------------------------------------------------------------
        if (py_bool(this.owner.ai.in_building)) {
            this.owner.ai.squad.max_distance_human = 75;
        } else {
            this.owner.ai.squad.max_distance_human = 300;
        }

        // building cover: head to closest building on recent fire (or while defending)
        building = this.owner.ai.closest_building;
        if (py_bool((building !== null))) {
            orders = py_get(py_get(this.owner.ai.memory, "task_squad_leader"), "orders");
            if (py_bool(py_any(py_iter(orders).map((o) => (o.is_retreat))))) {
                return;
            }
            has_defend_order = py_any(py_iter(orders).map((o) => (o.order_defend_area)));

            recent_fire = ((this.owner.grid_square.last_gun_fired + 30) > this.owner.world.world_seconds);

            bdist = math_2d.get_distance(this.owner.world_coords, building.world_coords);
            cover_dist = (building.collision_radius * 0.5);
            if (py_bool((((_t: any) => py_bool(_t) ? ((((_t: any) => py_bool(_t) ? _t : (recent_fire))(has_defend_order))) : _t)((bdist > cover_dist))))) {
                if (py_bool(!(py_bool(this.owner.ai.in_vehicle())))) {
                    this.owner.ai.switch_task_move_to_location(building.world_coords, null);
                    this.owner.ai.speak(`Take cover in that ${py_str(building.name)}`);
                }
            }
        }
    }

    think_slow() {

        // ---------------------------------------------------------------------------
        py_set(py_get(this.owner.ai.memory, "task_squad_leader"), "last_think_time", this.owner.world.world_seconds);

        // re-randomize for next think (0.5s to 5s)
        py_set(py_get(this.owner.ai.memory, "task_squad_leader"), "think_interval", random.uniform(0.5, 5.0));

        // -- do the longer thing ---
        this.review_orders();
    }

    update_task_squad_leader() {
        // Squad leader AI task for temporary tactical oversight
        let recent_fire: any;
        let last_think_time: any;
        let think_interval: any;

        // ---------------------------------------------------------------------------
        if (py_bool(this.owner.ai.is_civilian)) {
            recent_fire = ((this.owner.grid_square.last_gun_fired + 30) > this.owner.world.world_seconds);
            if (py_bool(recent_fire)) {
                this.owner.ai.civilian_flee_gunfire();
                return;
            }
        }

        last_think_time = py_get(py_get(this.owner.ai.memory, "task_squad_leader"), "last_think_time");
        think_interval = py_get(py_get(this.owner.ai.memory, "task_squad_leader"), "think_interval");

        if (py_bool(((this.owner.world.world_seconds - last_think_time) > think_interval))) {
            this.think_slow();
        } else {
            this.think_fast();
        }

        // if we reached the end still in task_squad_leader, yield to general think
        // so the leader periodically runs full priorities (threats, ammo, medic, etc.)
        if (py_bool(py_eq(py_mapping_get(this.owner.ai.memory, "current_task"), "task_squad_leader"))) {
            this.owner.ai.switch_task_think();
        }
    }

}
