/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * all the code for self debug of the world state. this can be triggered through the debug menu (~)
 */

import { py_bool, py_catch, py_eq, py_format, py_get, py_hasattr, py_in, py_is_float_field, py_items, py_iter, py_len, py_mapping_get, py_print, py_set, py_sorted, py_str, py_str_num, py_sum, py_values } from "../ts_compat/py_runtime.js";

import * as math_2d from "./math_2d.js";

//---------------------------------------------------------------------------
export function run_object_counts_report(world: any) {
    // generates a list of objects in world with a count per type
    let wo_list: any;
    let b: any;
    let total_objects: any;
    let key: any;
    let value: any;

    wo_list = {};
    for (b of py_iter(world.grid_manager.get_all_objects())) {
        if (py_bool(py_in(wo_list, b.world_builder_identity))) {
            py_set(wo_list, b.world_builder_identity, (py_get(wo_list, b.world_builder_identity) + 1));
        } else {
            py_set(wo_list, b.world_builder_identity, 1);
        }
    }

    total_objects = py_sum(py_values(wo_list));
    py_print("------------------------------------");
    py_print(`world object count. total : ${py_str(total_objects)}`);
    py_print("------------------------------------");

    for (const _pair of py_iter(py_sorted(py_items(wo_list), (item) => (py_get(item, 1)), true))) {
        key = _pair[0];
        value = _pair[1];
        py_print(key, "count:", value);
    }
    py_print("------------------------------------");
}

//---------------------------------------------------------------------------
export function check_task_vehicle_crew(b: any, issues: any, world: any) {
    // sanity checks for task_vehicle_crew
    let vcrew: any;
    let expected_keys: any;
    let key: any;
    let vehicle_role: any;
    let distance: any;

    vcrew = py_mapping_get(b.ai.memory, "task_vehicle_crew", {});
    expected_keys = ["vehicle_role", "current_action", "current_action_details", "target", "calculated_turret_angle", "engage_primary_weapon", "engage_coaxial_weapon", "engage_indirect_fire", "calculated_vehicle_angle", "calculated_distance_to_target", "last_think_time", "think_interval", "reload_start_time", "vehicle_order", "fire_missions", "vehicle_hits"];
    for (key of py_iter(expected_keys)) {
        if (py_bool(!(py_in(vcrew, key)))) {
            issues.push(`${py_str(b.name)} missing ${py_str(key)} in task_vehicle_crew memory`);
        }
    }

    vehicle_role = py_mapping_get(vcrew, "vehicle_role");
    if (py_bool((vehicle_role === null))) {
        issues.push(`${py_str(b.name)} vehicle_role is None in task_vehicle_crew`);
    } else if (py_bool((vehicle_role.vehicle === null))) {
        issues.push(`${py_str(b.name)} vehicle_role.vehicle is None`);
    } else {
        if (py_bool(!(py_in(world.grid_manager.get_all_objects(), vehicle_role.vehicle)))) {
            issues.push(`${py_str(b.name)} vehicle not in world objects`);
        }
        if (py_bool((vehicle_role.vehicle.in_world === false))) {
            issues.push(`${py_str(b.name)} vehicle not in world`);
        }
        if (py_bool((vehicle_role.role_occupied === false))) {
            issues.push(`${py_str(b.name)} vehicle_role not occupied`);
        }
        if (py_bool(!(py_eq(vehicle_role.human, b)))) {
            issues.push(`${py_str(b.name)} vehicle_role.human mismatch`);
        }
        if (py_bool(!(py_in(vehicle_role.vehicle.ai.vehicle_crew, vehicle_role)))) {
            issues.push(`${py_str(b.name)} vehicle_role not in vehicle crew`);
        }
        // check distance (crew should be at/near their vehicle)
        distance = math_2d.get_distance(b.world_coords, vehicle_role.vehicle.world_coords);
        if (py_bool((distance > 100))) {
            issues.push(`${py_str(b.name)} too far from vehicle ${py_str(vehicle_role.vehicle.name)} (${py_format(distance, ".1f")} units)`);
        }
    }
}

//---------------------------------------------------------------------------
export function check_task_enter_vehicle(b: any, issues: any, world: any) {
    // sanity checks for task_enter_vehicle
    let task_mem: any;
    let key: any;
    let vehicle: any;
    let distance: any;

    task_mem = py_mapping_get(b.ai.memory, "task_enter_vehicle", {});
    for (key of py_iter(["vehicle", "vehicle_order", "original_distance_to_vehicle"])) {
        if (py_bool(!(py_in(task_mem, key)))) {
            issues.push(`${py_str(b.name)} missing ${py_str(key)} in task_enter_vehicle memory`);
        }
    }

    vehicle = py_mapping_get(task_mem, "vehicle");
    if (py_bool((vehicle === null))) {
        issues.push(`${py_str(b.name)} vehicle is None in task_enter_vehicle`);
    } else {
        if (py_bool(!(py_in(world.grid_manager.get_all_objects(), vehicle)))) {
            issues.push(`${py_str(b.name)} target vehicle not in world objects`);
        }
        if (py_bool((vehicle.in_world === false))) {
            issues.push(`${py_str(b.name)} target vehicle not in world`);
        }
        if (py_bool(vehicle.ai.vehicle_disabled)) {
            issues.push(`${py_str(b.name)} target vehicle is disabled`);
        }
        distance = math_2d.get_distance(b.world_coords, vehicle.world_coords);
        if (py_bool((distance > b.ai.max_walk_distance))) {
            issues.push(`${py_str(b.name)} target vehicle too far (${py_format(distance, ".1f")} > ${py_str(b.ai.max_walk_distance)})`);
        }
    }
}

//---------------------------------------------------------------------------
export function check_task_move_to_location(b: any, issues: any, world: any) {
    // sanity checks for task_move_to_location
    let task_mem: any;
    let key: any;
    let dest: any;
    let mo: any;

    task_mem = py_mapping_get(b.ai.memory, "task_move_to_location", {});
    for (key of py_iter(["destination", "moving_object", "last_think_time", "think_interval"])) {
        if (py_bool(!(py_in(task_mem, key)))) {
            issues.push(`${py_str(b.name)} missing ${py_str(key)} in task_move_to_location memory`);
        }
    }

    dest = py_mapping_get(task_mem, "destination");
    if (py_bool((dest !== null))) {
        if (py_bool(!(py_bool((((_t: any) => py_bool(_t) ? (py_eq(py_len(dest), 2)) : _t)((Array.isArray(dest) || Array.isArray(dest)))))))) {
            issues.push(`${py_str(b.name)} destination is not a 2-element list/tuple: ${py_str(dest)}`);
        } else if (py_bool((((_t: any) => py_bool(_t) ? _t : ((Math.abs(py_get(dest, 1)) > 50000)))((Math.abs(py_get(dest, 0)) > 50000))))) {
            issues.push(`${py_str(b.name)} destination out of bounds: ${py_str(dest)}`);
        }
    }

    mo = py_mapping_get(task_mem, "moving_object");
    if (py_bool((mo !== null))) {
        if (py_bool(!(py_in(world.grid_manager.get_all_objects(), mo)))) {
            issues.push(`${py_str(b.name)} moving_object not in world objects`);
        }
        if (py_bool((mo.in_world === false))) {
            issues.push(`${py_str(b.name)} moving_object not in world`);
        }
    }
}

//---------------------------------------------------------------------------
export function check_task_engage_enemy(b: any, issues: any, world: any) {
    // sanity checks for task_engage_enemy
    let task_mem: any;
    let key: any;
    let enemy: any;
    let distance: any;

    task_mem = py_mapping_get(b.ai.memory, "task_engage_enemy", {});
    for (key of py_iter(["enemy", "last_think_time", "think_interval"])) {
        if (py_bool(!(py_in(task_mem, key)))) {
            issues.push(`${py_str(b.name)} missing ${py_str(key)} in task_engage_enemy memory`);
        }
    }

    enemy = py_mapping_get(task_mem, "enemy");
    if (py_bool((enemy === null))) {
        issues.push(`${py_str(b.name)} enemy is None in task_engage_enemy`);
    } else {
        if (py_bool(!(py_in(world.grid_manager.get_all_objects(), enemy)))) {
            issues.push(`${py_str(b.name)} enemy not in world objects`);
        }
        if (py_bool((enemy.in_world === false))) {
            issues.push(`${py_str(b.name)} enemy not in world`);
        }
        if (py_bool(!(py_bool((((_t: any) => py_bool(_t) ? _t : (enemy.is_vehicle))(enemy.is_human)))))) {
            issues.push(`${py_str(b.name)} enemy is neither human nor vehicle`);
        }
        distance = math_2d.get_distance(b.world_coords, enemy.world_coords);
        if (py_bool((distance > 5000))) {
            issues.push(`${py_str(b.name)} enemy too far (${py_format(distance, ".1f")} units)`);
        }
    }
}

//---------------------------------------------------------------------------
export function check_task_exit_vehicle(b: any, issues: any, _world: any) {
    // minimal sanity for task_exit_vehicle (memory is intentionally empty)
    if (py_bool(!(py_in(b.ai.memory, "task_exit_vehicle")))) {
        issues.push(`${py_str(b.name)} missing task_exit_vehicle memory dict`);
    }
}

//---------------------------------------------------------------------------
export function check_task_loot_container(b: any, issues: any, world: any) {
    // sanity for task_loot_container
    let task_mem: any;
    let container: any;

    task_mem = py_mapping_get(b.ai.memory, "task_loot_container", {});
    if (py_bool(!(py_in(task_mem, "container")))) {
        issues.push(`${py_str(b.name)} missing container in task_loot_container memory`);
    }
    container = py_mapping_get(task_mem, "container");
    if (py_bool((container !== null))) {
        if (py_bool(!(py_in(world.grid_manager.get_all_objects(), container)))) {
            issues.push(`${py_str(b.name)} loot container not in world objects`);
        }
        if (py_bool((container.in_world === false))) {
            issues.push(`${py_str(b.name)} loot container not in world`);
        }
    }
}

//---------------------------------------------------------------------------
export function check_task_medic(b: any, issues: any, world: any) {
    // sanity for task_medic
    let task_mem: any;
    let key: any;
    let h: any;
    let patient: any;

    task_mem = py_mapping_get(b.ai.memory, "task_medic", {});
    for (key of py_iter(["wounded_humans", "current_patient"])) {
        if (py_bool(!(py_in(task_mem, key)))) {
            issues.push(`${py_str(b.name)} missing ${py_str(key)} in task_medic memory`);
        }
    }
    for (h of py_iter((((_t: any) => py_bool(_t) ? _t : ([]))(py_mapping_get(task_mem, "wounded_humans"))))) {
        if (py_bool((h !== null))) {
            if (py_bool(!(py_in(world.grid_manager.get_all_objects(), h)))) {
                issues.push(`${py_str(b.name)} medic target ${py_str(h.name)} not in world objects`);
            }
            if (py_bool((h.in_world === false))) {
                issues.push(`${py_str(b.name)} medic target ${py_str(h.name)} not in world`);
            }
        }
    }
    patient = py_mapping_get(task_mem, "current_patient");
    if (py_bool((patient !== null))) {
        if (py_bool(!(py_in(world.grid_manager.get_all_objects(), patient)))) {
            issues.push(`${py_str(b.name)} current_patient not in world objects`);
        }
        if (py_bool((patient.in_world === false))) {
            issues.push(`${py_str(b.name)} current_patient not in world`);
        }
    }
}

//---------------------------------------------------------------------------
export function check_task_mechanic(b: any, issues: any, world: any) {
    // sanity for task_mechanic
    let task_mem: any;
    let key: any;
    let v: any;
    let veh: any;

    task_mem = py_mapping_get(b.ai.memory, "task_mechanic", {});
    for (key of py_iter(["damaged_vehicles", "current_vehicle"])) {
        if (py_bool(!(py_in(task_mem, key)))) {
            issues.push(`${py_str(b.name)} missing ${py_str(key)} in task_mechanic memory`);
        }
    }
    for (v of py_iter((((_t: any) => py_bool(_t) ? _t : ([]))(py_mapping_get(task_mem, "damaged_vehicles"))))) {
        if (py_bool((v !== null))) {
            if (py_bool(!(py_in(world.grid_manager.get_all_objects(), v)))) {
                issues.push(`${py_str(b.name)} mechanic target vehicle not in world objects`);
            }
            if (py_bool((v.in_world === false))) {
                issues.push(`${py_str(b.name)} mechanic target vehicle not in world`);
            }
        }
    }
    veh = py_mapping_get(task_mem, "current_vehicle");
    if (py_bool((veh !== null))) {
        if (py_bool(!(py_in(world.grid_manager.get_all_objects(), veh)))) {
            issues.push(`${py_str(b.name)} current_vehicle not in world objects`);
        }
        if (py_bool((veh.in_world === false))) {
            issues.push(`${py_str(b.name)} current_vehicle not in world`);
        }
    }
}

//---------------------------------------------------------------------------
export function check_task_pickup_objects(b: any, issues: any, world: any) {
    // sanity for task_pickup_objects
    let task_mem: any;
    let obj: any;

    task_mem = py_mapping_get(b.ai.memory, "task_pickup_objects", {});
    if (py_bool(!(py_in(task_mem, "objects")))) {
        issues.push(`${py_str(b.name)} missing objects in task_pickup_objects memory`);
    }
    for (obj of py_iter((((_t: any) => py_bool(_t) ? _t : ([]))(py_mapping_get(task_mem, "objects"))))) {
        if (py_bool((obj !== null))) {
            if (py_bool(!(py_in(world.grid_manager.get_all_objects(), obj)))) {
                issues.push(`${py_str(b.name)} pickup target not in world objects`);
            }
            if (py_bool((obj.in_world === false))) {
                issues.push(`${py_str(b.name)} pickup target not in world`);
            }
        }
    }
}

//---------------------------------------------------------------------------
export function check_task_player_control(b: any, issues: any, _world: any) {
    // minimal sanity for task_player_control (memory intentionally minimal for player)
    if (py_bool((((_t: any) => py_bool(_t) ? (!(py_in(b.ai.memory, "task_player_control"))) : _t)(!(py_bool(b.is_player)))))) {
        issues.push(`${py_str(b.name)} missing task_player_control memory dict`);
    }
}

//---------------------------------------------------------------------------
export function check_task_reload(b: any, issues: any, world: any) {
    // sanity for task_reload
    let task_mem: any;
    let key: any;
    let weapon: any;

    task_mem = py_mapping_get(b.ai.memory, "task_reload", {});
    for (key of py_iter(["weapon", "reload_start_time"])) {
        if (py_bool(!(py_in(task_mem, key)))) {
            issues.push(`${py_str(b.name)} missing ${py_str(key)} in task_reload memory`);
        }
    }
    weapon = py_mapping_get(task_mem, "weapon");
    if (py_bool((weapon !== null))) {
        if (py_bool((((_t: any) => py_bool(_t) ? (!(py_in(world.grid_manager.get_all_objects(), weapon))) : _t)(!(py_in(b.ai.inventory, weapon)))))) {
            issues.push(`${py_str(b.name)} reload weapon neither in inventory nor world objects`);
        }
        if (py_bool((((_t: any) => py_bool(_t) ? ((weapon.in_world === false)) : _t)(py_hasattr(weapon, "in_world"))))) {
            issues.push(`${py_str(b.name)} reload weapon not in world`);
        }
    }
}

//---------------------------------------------------------------------------
export function check_task_sit_down(b: any, issues: any, world: any) {
    // sanity for task_sit_down
    let task_mem: any;
    let key: any;
    let furn: any;

    task_mem = py_mapping_get(b.ai.memory, "task_sit_down", {});
    for (key of py_iter(["status", "furniture_object", "sit_start_time", "sit_duration"])) {
        if (py_bool(!(py_in(task_mem, key)))) {
            issues.push(`${py_str(b.name)} missing ${py_str(key)} in task_sit_down memory`);
        }
    }
    furn = py_mapping_get(task_mem, "furniture_object");
    if (py_bool((furn !== null))) {
        if (py_bool(!(py_in(world.grid_manager.get_all_objects(), furn)))) {
            issues.push(`${py_str(b.name)} sit furniture not in world objects`);
        }
        if (py_bool((furn.in_world === false))) {
            issues.push(`${py_str(b.name)} sit furniture not in world`);
        }
    }
}

//---------------------------------------------------------------------------
export function check_task_command(b: any, issues: any, _world: any) {
    // sanity for task_command
    let task_mem: any;
    let key: any;

    task_mem = py_mapping_get(b.ai.memory, "task_command", {});
    for (key of py_iter(["last_think_time", "think_interval", "hold_coords"])) {
        if (py_bool(!(py_in(task_mem, key)))) {
            issues.push(`${py_str(b.name)} missing ${py_str(key)} in task_command memory`);
        }
    }
}

//---------------------------------------------------------------------------
export function check_task_squad_leader(b: any, issues: any, _world: any) {
    // sanity for task_squad_leader (orders are TacticalOrder objects, not world objs)
    let task_mem: any;
    let key: any;

    task_mem = py_mapping_get(b.ai.memory, "task_squad_leader", {});
    for (key of py_iter(["last_think_time", "think_interval", "orders"])) {
        if (py_bool(!(py_in(task_mem, key)))) {
            issues.push(`${py_str(b.name)} missing ${py_str(key)} in task_squad_leader memory`);
        }
    }
}

//---------------------------------------------------------------------------
export function check_task_think(b: any, issues: any, _world: any) {
    // minimal sanity for task_think
    if (py_bool(!(py_in(b.ai.memory, "task_think")))) {
        issues.push(`${py_str(b.name)} missing task_think memory dict`);
    }
}

//---------------------------------------------------------------------------
export function check_task_think_idle(b: any, issues: any, _world: any) {
    // minimal sanity for task_think_idle
    if (py_bool(!(py_in(b.ai.memory, "task_think_idle")))) {
        issues.push(`${py_str(b.name)} missing task_think_idle memory dict`);
    }
}

//---------------------------------------------------------------------------
export function check_task_wait(b: any, issues: any, _world: any) {
    // sanity for task_wait
    let task_mem: any;

    task_mem = py_mapping_get(b.ai.memory, "task_wait", {});
    if (py_bool(!(py_in(task_mem, "end_time")))) {
        issues.push(`${py_str(b.name)} missing end_time in task_wait memory`);
    }
}

//---------------------------------------------------------------------------
export function check_task_trader(b: any, issues: any, world: any) {
    // sanity for task_trader
    let task_mem: any;
    let key: any;
    let building: any;

    task_mem = py_mapping_get(b.ai.memory, "task_trader", {});
    for (key of py_iter(["status", "building", "customer", "last_think_time", "think_interval"])) {
        if (py_bool(!(py_in(task_mem, key)))) {
            issues.push(`${py_str(b.name)} missing ${py_str(key)} in task_trader memory`);
        }
    }
    building = py_mapping_get(task_mem, "building");
    if (py_bool((building !== null))) {
        if (py_bool((building.in_world === false))) {
            issues.push(`${py_str(b.name)} trader building not in world`);
        } else if (py_bool(!(py_in(world.grid_manager.get_all_objects(), building)))) {
            issues.push(`${py_str(b.name)} trader building not in world objects`);
        }
    }
}

//---------------------------------------------------------------------------
export function check_vehicle_sanity(b: any, issues: any, world: any) {
    // sanity checks for vehicles
    let i: any;
    let role: any;
    let vc: any;
    let engine: any;
    let current_fuel: any;
    let max_fuel: any;
    let distance: any;
    let total_wheels: any;
    let healthy_wheels: any;
    let wheel: any;

    {
        const _seq = b.ai.vehicle_crew;
        for (let _ei = 0; _ei < py_len(_seq); _ei++) {
            i = _ei;
            role = py_get(_seq, _ei);
            if (py_bool((((_t: any) => py_bool(_t) ? ((role.human === null)) : _t)(role.role_occupied)))) {
                issues.push(`CRITICAL DATA ERROR: ${py_str(b.name)} role ${py_str(role.role_name)} is OCCUPIED but human is None!`);
                role.role_occupied = false;
            }
            if (py_bool((((_t: any) => py_bool(_t) ? ((role.human !== null)) : _t)(!(py_bool(role.role_occupied)))))) {
                issues.push(`CRITICAL DATA ERROR: ${py_str(b.name)} role ${py_str(role.role_name)} is EMPTY but human ${py_str(role.human.name)} is assigned!`);
                issues.push(` Human memory dump ${py_str(role.human.ai.memory)}`);
                if (py_bool(py_in(role.human.ai.memory, "task_vehicle_crew"))) {
                    vc = py_get(role.human.ai.memory, "task_vehicle_crew");
                    if (py_bool(py_mapping_get(vc, "vehicle_role"))) {
                        issues.push(`  Human points to role: ${py_str(py_get(vc, "vehicle_role").role_name)}`);
                        issues.push(`  This role is NOT in this vehicle's crew list!`);
                    }
                }
                role.human = null;
            }
            if (py_bool((((_t: any) => py_bool(_t) ? (role.human) : _t)(role.role_occupied)))) {
                if (py_bool((role.human.ai.blood_pressure < 30))) {
                    issues.push(`${py_str(b.name)} crew ${py_str(role.human.name)} blood pressure (${py_str_num(role.human.ai.blood_pressure, py_is_float_field(role.human.ai, "blood_pressure"))}) low`);
                }
                if (py_bool(!(py_in(world.grid_manager.get_all_objects(), role.human)))) {
                    issues.push(`${py_str(b.name)} crew ${py_str(role.human.name)} not in world objects`);
                }
                if (py_bool((role.human.in_world === false))) {
                    issues.push(`${py_str(b.name)} crew ${py_str(role.human.name)} not in world`);
                }
                if (py_bool(!(py_eq(py_mapping_get(role.human.ai.memory, "current_task"), "task_vehicle_crew")))) {
                    issues.push(`${py_str(b.name)} crew ${py_str(role.human.name)} memory[current_task] is ${py_str(py_get(role.human.ai.memory, "current_task"))} not task_vehicle_crew`);
                }
                if (py_bool(!(py_in(py_mapping_get(role.human.ai.memory, "task_vehicle_crew", {}), "vehicle_role")))) {
                    issues.push(`${py_str(b.name)} crew ${py_str(role.human.name)} missing vehicle_role in memory`);
                } else if (py_bool(!(py_eq(py_get(py_get(role.human.ai.memory, "task_vehicle_crew"), "vehicle_role"), role)))) {
                    issues.push(`${py_str(b.name)} crew ${py_str(role.human.name)} vehicle_role mismatch`);
                    role.human = null;
                    role.role_occupied = false;
                }
            }
        }
    }

    // check engines
    for (engine of py_iter(b.ai.engines)) {
        if (py_bool((((_t: any) => py_bool(_t) ? ((b.ai.vehicle_disabled === false)) : _t)(engine.ai.engine_on)))) {
            if (py_bool(engine.ai.internal_combustion)) {
                if (py_bool(py_eq(py_len(b.ai.fuel_tanks), 0))) {
                    issues.push(`${py_str(b.name)} engine on but no fuel tanks`);
                } else {
                    const _unpack = b.ai.read_fuel_gauge();
                    current_fuel = _unpack[0];
                    max_fuel = _unpack[1];
                    if (py_bool(py_eq(current_fuel, 0))) {
                        issues.push(`${py_str(b.name)} engine on but no fuel`);
                    }
                }
            }
        }
    }

    // check ammo rack
    if (py_bool((py_len(b.ai.ammo_rack) > b.ai.ammo_rack_capacity))) {
        issues.push(`${py_str(b.name)} ammo rack over capacity: ${py_str(py_len(b.ai.ammo_rack))} > ${py_str(b.ai.ammo_rack_capacity)}`);
    }

    // check towed object
    if (py_bool((b.ai.towed_object !== null))) {
        if (py_bool(!(py_in(world.grid_manager.get_all_objects(), b.ai.towed_object)))) {
            issues.push(`${py_str(b.name)} towed_object not in world objects`);
        }
        if (py_bool((b.ai.towed_object.in_world === false))) {
            issues.push(`${py_str(b.name)} towed_object not in world`);
        }
        distance = math_2d.get_distance(b.world_coords, b.ai.towed_object.world_coords);
        if (py_bool((distance > 200))) {
            issues.push(`${py_str(b.name)} towed_object too far (${py_format(distance, ".1f")} units)`);
        }
    }

    // check wheels if present
    total_wheels = (((py_len(b.ai.front_left_wheels) + py_len(b.ai.front_right_wheels)) + py_len(b.ai.rear_left_wheels)) + py_len(b.ai.rear_right_wheels));
    if (py_bool((total_wheels > 0))) {
        healthy_wheels = 0;
        for (wheel of py_iter((((b.ai.front_left_wheels + b.ai.front_right_wheels) + b.ai.rear_left_wheels) + b.ai.rear_right_wheels))) {
            if (py_bool(!(py_bool(wheel.ai.destroyed)))) {
                healthy_wheels += 1;
            }
        }
        if (py_bool((healthy_wheels < (b.ai.min_wheels_per_side_front + b.ai.min_wheels_per_side_rear)))) {
            if (py_bool(!(py_bool(b.ai.vehicle_disabled)))) {
                issues.push(`${py_str(b.name)} insufficient healthy wheels but not disabled`);
            }
        }
    }

    // check electrical system
    if (py_bool((((_t: any) => py_bool(_t) ? (b.ai.engines_on) : _t)((((_t: any) => py_bool(_t) ? (!(py_bool(b.ai.electrical_system_functioning))) : _t)((py_len(b.ai.batteries) > 0))))))) {
        issues.push(`${py_str(b.name)} has batteries but electrical system not functioning`);
    }
}

// ---------------------------------------------------------------------------
export function check_human_primary_weapon(b: any, issues: any, _world: any) {
    // sanity checks for human primary_weapon
    let item: any;
    let weapon_name: any;
    let ammo_gun: any;
    let ammo_inventory: any;
    let _: any;
    let e: any;

    if (py_bool((b.ai.primary_weapon === null))) {
        for (item of py_iter(b.ai.inventory)) {
            if (py_bool((((_t: any) => py_bool(_t) ? ((item.ai.equipper === null)) : _t)(item.is_gun)))) {
                issues.push(`${py_str(b.name)} has unequipped gun ${py_str(item.name)} in inventory but primary_weapon is None`);
                break;
            }
        }
    } else {
        try {
            weapon_name = b.ai.primary_weapon.name;
        } catch (_err) {
            if (py_catch(_err, ["AttributeError"])) {
                weapon_name = b.ai.primary_weapon;
            } else {
                throw _err;
            }
        }

        // primary_weapon is not None
        if (py_bool(!(py_in(b.ai.inventory, b.ai.primary_weapon)))) {
            issues.push(`${py_str(b.name)} primary_weapon ${py_str(weapon_name)} not in inventory`);
        } else if (py_bool(!(py_eq(b.ai.primary_weapon.ai.equipper, b)))) {
            issues.push(`${py_str(b.name)} primary_weapon ${py_str(weapon_name)} equipper mismatch`);
        } else {
            try {
                const _unpack = b.ai.check_ammo(b.ai.primary_weapon, b);
                ammo_gun = _unpack[0];
                ammo_inventory = _unpack[1];
                if (py_bool((((_t: any) => py_bool(_t) ? (!(py_bool(b.ai.primary_weapon.ai.damaged))) : _t)((((_t: any) => py_bool(_t) ? (py_eq(ammo_inventory, 0)) : _t)(py_eq(ammo_gun, 0))))))) {
                    issues.push(`${py_str(b.name)} primary_weapon ${py_str(weapon_name)} has no ammo and may need resupply`);
                }
            } catch (_err) {
                if (py_catch(_err, ["Exception"])) {
                    e = _err;
                    issues.push(`${py_str(b.name)} primary_weapon check failed: ${py_str(e)}`);
                } else {
                    throw _err;
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------
export function run_wo_objects_check(world: any) {
    // sanity checks all world objects
    let b: any;
    let issues: any;
    let current_task: any;
    let task_checkers: any;
    let checker: any;
    let c: any;

    py_print("------------------------------------");
    py_print("world object check ");
    py_print("------------------------------------");

    for (b of py_iter(world.grid_manager.get_all_objects())) {
        issues = [];
        if (py_bool((b.in_world === false))) {
            issues.push(`${py_str(b.name)} .in_world is False`);
        }
        if (py_bool((b.grid_square === null))) {
            issues.push(`${py_str(b.name)} .grid_square is None`);
        } else if (py_bool(!(py_in(b.grid_square.wo_objects, b)))) {
            issues.push(`${py_str(b.name)} not in .grid_square.wo_objects`);
        }

        if (py_bool(b.is_human)) {
            current_task = py_mapping_get(b.ai.memory, "current_task", "");
            // task -> checker function map (keeps dispatch clean & matches AI task_map pattern)
            task_checkers = {"task_vehicle_crew": check_task_vehicle_crew, "task_enter_vehicle": check_task_enter_vehicle, "task_move_to_location": check_task_move_to_location, "task_engage_enemy": check_task_engage_enemy, "task_exit_vehicle": check_task_exit_vehicle, "task_loot_container": check_task_loot_container, "task_medic": check_task_medic, "task_mechanic": check_task_mechanic, "task_pickup_objects": check_task_pickup_objects, "task_player_control": check_task_player_control, "task_reload": check_task_reload, "task_sit_down": check_task_sit_down, "task_squad_leader": check_task_squad_leader, "task_command": check_task_command, "task_think": check_task_think, "task_think_idle": check_task_think_idle, "task_wait": check_task_wait, "task_trader": check_task_trader};
            checker = py_mapping_get(task_checkers, current_task);
            if (py_bool(checker)) {
                checker(b, issues, world);
            }

            // general human sanity checks
            check_human_primary_weapon(b, issues, world);

        } else if (py_bool(b.is_vehicle)) {
            check_vehicle_sanity(b, issues, world);
        }

        if (py_bool((py_len(issues) > 0))) {
            py_print("----------");
            for (c of py_iter(issues)) {
                py_print(c);
            }
            py_print("----------");
        }
    }

    py_print("------------------------------------");
}

//---------------------------------------------------------------------------
export function start(world: any) {
    // entry point. starts the debug
    run_object_counts_report(world);

    // object sanity check
    run_wo_objects_check(world);
}
