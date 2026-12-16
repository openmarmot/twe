/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : vehicle driver code
 */

import { py_bool, py_eq, py_get, py_getattr, py_hasattr, py_id, py_in, py_iter, py_len, py_list, py_mapping_get, py_mapping_pop, py_set, py_slice, py_str } from "../ts_compat/py_runtime.js";
import { py_mod, py_int } from "../ts_compat/python_semantics.js";

import * as random from "../ts_compat/random.js";
import { copy, deepcopy } from "../ts_compat/copy.js";
import { VehicleCrewAction } from "./ai_human_vehicle_crew_action.js";
import * as math_2d from "../engine/math_2d.js";
import * as log from "../engine/log.js";
import { VehicleOrder } from "../engine/vehicle_order.js";

// import built in modules

// import custom packages

export class AIHumanVehicleDriver {
    owner: any;
    vehicle_arrival_distance: any;
    min_reposition_move: any;

    constructor(owner: any) {
        this.owner = owner;

        // distance tuning
        // when a vehicle is < this distance to a target it is considered arrived
        this.vehicle_arrival_distance = 150;
        // reposition orders must move at least this far or they instantly "arrive"
        // and stall with gunner still WAITING_FOR_BETTER_ANGLE / CLOSE_DISTANCE
        this.min_reposition_move = 300;
    }

    action() {
        let vehicle: any;
        let current_action: any;
        let calculated_distance: any;
        let calculated_vehicle_angle: any;
        let current_angle: any;
        let desired_angle: any;
        let diff: any;
        let mem: any;
        let elapsed: any;

        // ---------------------------------------------------------------------------
        vehicle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
        vehicle.ai.throttle = 0;
        vehicle.ai.brake_power = 1;

        current_action = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action");
        if (py_bool(py_eq(current_action, VehicleCrewAction.DRIVING))) {
            calculated_distance = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "calculated_distance_to_target");
            calculated_vehicle_angle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "calculated_vehicle_angle");

            // initial throttle settings
            if (py_bool((calculated_distance < 150))) {
                vehicle.ai.throttle = 0;
                vehicle.ai.brake_power = 1;
            } else if (py_bool((calculated_distance < 300))) {
                vehicle.ai.throttle = 0.5;
                vehicle.ai.brake_power = 0;
            } else {
                vehicle.ai.throttle = 1;
                vehicle.ai.brake_power = 0;
            }

            // Normalize both angles to [0, 360)
            current_angle = math_2d.get_normalized_angle(vehicle.rotation_angle);
            desired_angle = math_2d.get_normalized_angle(calculated_vehicle_angle);

            // Compute shortest signed difference (-180 to +180)
            diff = (py_mod(((desired_angle - current_angle) + 180), 360) - 180);

            // If close enough, snap to exact angle and neutral steering
            if (py_bool((Math.abs(diff) <= 4))) {
                vehicle.ai.handle_steer_neutral();
                vehicle.rotation_angle = desired_angle;
                vehicle.ai.update_heading();
            } else if (py_bool((diff > 0))) {
                vehicle.ai.handle_steer_left();
                // helps turn faster
                if (py_bool((vehicle.ai.throttle > 0.5))) {
                    vehicle.ai.throttle = 0.5;
                }
            } else {
                vehicle.ai.handle_steer_right();
                // helps turn faster
                if (py_bool((vehicle.ai.throttle > 0.5))) {
                    vehicle.ai.throttle = 0.5;
                }
            }

            return;
        }

        if (py_bool(py_eq(current_action, VehicleCrewAction.ROTATING))) {
            calculated_vehicle_angle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "calculated_vehicle_angle");

            mem = py_get(this.owner.ai.memory, "task_vehicle_crew");
            if (py_bool(!(py_in(mem, "rotate_start_time")))) {
                py_set(mem, "rotate_start_time", this.owner.world.world_seconds);
            }

            if (py_bool(py_eq(vehicle.ai.current_speed, 0))) {
                vehicle.ai.throttle = 0.6;
                vehicle.ai.brake_power = 0.8;
            } else if (py_bool((vehicle.ai.current_speed > 12))) {
                vehicle.ai.throttle = 0;
                vehicle.ai.brake_power = 0.9;
            } else {
                vehicle.ai.throttle = 0.35;
                vehicle.ai.brake_power = 0.5;
            }

            // Normalize both angles to [0, 360)
            current_angle = math_2d.get_normalized_angle(vehicle.rotation_angle);
            desired_angle = math_2d.get_normalized_angle(calculated_vehicle_angle);

            // Compute shortest signed difference (-180 to +180)
            diff = (py_mod(((desired_angle - current_angle) + 180), 360) - 180);

            // If close enough, snap to exact angle and stop
            if (py_bool((Math.abs(diff) <= 6))) {
                vehicle.ai.handle_steer_neutral();
                vehicle.rotation_angle = desired_angle;
                vehicle.ai.update_heading();
                vehicle.ai.throttle = 0;
                vehicle.ai.brake_power = 1;
                py_mapping_pop(mem, "rotate_start_time", null, true);
                // this action is now done
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.IDLE);
            } else {
                if (py_bool((diff > 0))) {
                    vehicle.ai.handle_steer_left();
                } else {
                    vehicle.ai.handle_steer_right();
                }

                // stuck escape hatch for heavy / high-resistance cases
                elapsed = (this.owner.world.world_seconds - py_mapping_get(mem, "rotate_start_time", 0));
                if (py_bool((elapsed > 5.0))) {
                    vehicle.ai.throttle = Math.max(vehicle.ai.throttle, 0.65);
                    vehicle.ai.brake_power = Math.min(vehicle.ai.brake_power, 0.3);
                }
                if (py_bool((((_t: any) => py_bool(_t) ? ((Math.abs(diff) > 8)) : _t)((elapsed > 10.0))))) {
                    vehicle.ai.handle_steer_neutral();
                    vehicle.ai.throttle = 0;
                    vehicle.ai.brake_power = 1;
                    py_mapping_pop(mem, "rotate_start_time", null, true);
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.IDLE);
                }
            }
        }
    }

    think_vehicle_order() {
        // think about the drivers current vehicle order
        let order: any;
        let vehicle: any;
        let distance: any;
        let mem: any;
        let role: any;

        // ---------------------------------------------------------------------------
        order = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order");
        vehicle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (order.order_close_with_enemy))(order.order_drive_to_coords)))) {
            distance = math_2d.get_distance(vehicle.world_coords, order.world_coords);
            if (py_bool((((_t: any) => py_bool(_t) ? ((vehicle.ai.current_speed < 10)) : _t)((distance < this.vehicle_arrival_distance))))) {
                mem = py_get(this.owner.ai.memory, "task_vehicle_crew");
                py_set(mem, "current_action", VehicleCrewAction.WAITING);
                vehicle.ai.brake_power = 1;
                vehicle.ai.throttle = 0;

                if (py_bool(order.exit_vehicle_when_finished)) {
                    if (py_bool(vehicle.ai.is_transport)) {
                        for (role of py_iter(vehicle.ai.vehicle_crew)) {
                            if (py_bool(role.role_occupied)) {
                                role.human.ai.switch_task_exit_vehicle();
                            }
                        }
                    }
                }
                // this will also clear out any vehicle_orders they had

                // next better-angle request should escalate flank (same geometry
                // would no-op and leave gunner stuck advertising the wait)
                if (py_bool(order.order_close_with_enemy)) {
                    py_set(mem, "flank_attempt", (py_mapping_get(mem, "flank_attempt", 0) + 1));
                }

                // delete the order
                py_set(mem, "vehicle_order", null);

                return;
            }
            // default
            this.think_drive_to_destination(order.world_coords, distance);
            return;
        }
        if (py_bool(order.order_tow_object)) {
            return;
        }
    }

    think_drive_to_destination(destination: any, distance: any) {
        // perform actions necessary to start driving somewhere
        let vehicle: any;
        let rotation: any;
        let need_start: any;
        let b: any;
        let current_fuel: any;
        let max_fuel: any;

        // ---------------------------------------------------------------------------
        vehicle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;

        rotation = math_2d.get_rotation(vehicle.world_coords, destination);
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.DRIVING);
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "calculated_distance_to_target", distance);
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "calculated_vehicle_angle", rotation);
        // turn engines on
        // could do smarter checks here once engines have more stats
        need_start = false;
        for (b of py_iter(vehicle.ai.engines)) {
            if (py_bool((b.ai.engine_on === false))) {
                need_start = true;
                break;
            }
        }
        if (py_bool(need_start)) {
            const _unpack = vehicle.ai.read_fuel_gauge();
            current_fuel = _unpack[0];
            max_fuel = _unpack[1];
            if (py_bool((current_fuel > 0))) {
                vehicle.ai.handle_start_engines();
            } else {
                if (py_bool(py_eq(max_fuel, 0))) {
                    log.add_data("warn", `ai_human_vehicle think_drive_to_destination max_fuel==0 for vehicle ${py_str(vehicle.name)}`, true);
                }

                // out of fuel.
                // disable the vehicle for now. in the future we will want to try and get fuel and refuel
                vehicle.ai.vehicle_disabled = true;
            }
        }
    }

    check_rotation_required(rotation_required: any) {
        // handle common rotation logic
        let vehicle: any;
        let current_fuel: any;
        let max_fuel: any;
        let v: any;
        let current_angle: any;
        let desired_angle: any;
        let diff: any;
        let mem: any;
        let was_rotating: any;

        // ---------------------------------------------------------------------------
        vehicle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
        const _unpack = vehicle.ai.read_fuel_gauge();
        current_fuel = _unpack[0];
        max_fuel = _unpack[1];
        if (py_bool((((_t: any) => py_bool(_t) ? ((max_fuel > 0)) : _t)(py_eq(current_fuel, 0))))) {
            log.add_data("warn", `ai_human_vehicle.think_vehicle_role_driver waiting for driver ${py_str(this.owner.name)}  to rotate ${py_str(vehicle.name)} and out of fuel, marking vehicle disabled`, true);
            vehicle.ai.vehicle_disabled = true;
            return;
        }

        v = vehicle.rotation_angle;
        current_angle = math_2d.get_normalized_angle(v);
        desired_angle = math_2d.get_normalized_angle(rotation_required);
        diff = (py_mod(((desired_angle - current_angle) + 180), 360) - 180);
        if (py_bool((Math.abs(diff) <= 6))) {
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WAITING);
            vehicle.ai.brake_power = 1;
            vehicle.ai.throttle = 0;
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(0.5, 2.0));
            return;
        }
        // default
        mem = py_get(this.owner.ai.memory, "task_vehicle_crew");
        was_rotating = py_eq(py_get(mem, "current_action"), VehicleCrewAction.ROTATING);
        py_set(mem, "calculated_vehicle_angle", rotation_required);
        py_set(mem, "current_action", VehicleCrewAction.ROTATING);
        // start the rotation stopwatch when (re)entering ROTATING, but keep it
        // running while already rotating so the action() stuck-escape (elapsed
        // > 10s) can fire instead of being reset on every think.
        if (py_bool(!(py_bool(was_rotating)))) {
            py_set(mem, "rotate_start_time", this.owner.world.world_seconds);
        }
        return;
    }

    flank_sign_for_pair(vehicle: any, target_coords: any) {
        // stable left/right split so multiple friendlies do not all arc the same way
        let key: any;

        // ---------------------------------------------------------------------------
        key = ((py_id(vehicle) + py_int(py_get(target_coords, 0))) + py_int(py_get(target_coords, 1)));
        if (py_bool(py_eq(py_mod(key, 2), 0))) {
            return 1;
        }
        return (-(1));
    }

    calculate_engagement_position(vehicle_coords: any, target_coords: any, desired_range: any, angle_offset_deg: any = 0) {
        // point near the target at desired_range, optionally rotated off the radial line.
        //
        //         angle_offset_deg: degrees to rotate the vehicle->target bearing around the
        //         target. Non-zero values create an arc approach (flank) instead of driving
        //         straight down the gun line.
        //         
        let dist: any;
        let offset: any;
        let length: any;
        let scale: any;
        let dest: any;

        // ---------------------------------------------------------------------------
        dist = math_2d.get_distance(vehicle_coords, target_coords);
        if (py_bool((dist < 1.0))) {
            return math_2d.randomize_coordinates(py_list(target_coords), desired_range);
        }

        // vector from target toward our current position
        offset = [(py_get(vehicle_coords, 0) - py_get(target_coords, 0)), (py_get(vehicle_coords, 1) - py_get(target_coords, 1))];
        if (py_bool(!(py_eq(angle_offset_deg, 0)))) {
            offset = math_2d.get_vector_rotation(offset, angle_offset_deg);
        }

        length = math_2d.get_vector_length(offset);
        if (py_bool((length < 0.001))) {
            return math_2d.randomize_coordinates(py_list(target_coords), desired_range);
        }

        scale = (desired_range / length);
        dest = [(py_get(target_coords, 0) + (py_get(offset, 0) * scale)), (py_get(target_coords, 1) + (py_get(offset, 1) * scale))];
        // light scatter so multiple vehicles don't stack on the same point
        return math_2d.randomize_coordinates(dest, 50);
    }

    pick_reposition_destination(vehicle_coords: any, target_coords: any, desired_range: any, sign: any, attempt: any = 0) {
        // pick a flank/reposition point that is far enough to actually drive to.
        //
        //         Escalates arc (80->120->160->180) then flips side so repeated better-angle
        //         requests do not no-op on the same geometry.
        //         Returns (dest, attempt_index_used).
        //         
        let angles: any;
        let candidates: any;
        let s: any;
        let ang: any;
        let start: any;
        let i: any;
        let dest: any;

        // ---------------------------------------------------------------------------
        angles = [80, 120, 160, 180];
        candidates = [];
        for (s of py_iter([sign, (-(sign))])) {
            for (ang of py_iter(angles)) {
                candidates.push((ang * s));
            }
        }

        start = Math.max(0, Math.min(attempt, (py_len(candidates) - 1)));
        {
            const _start = start;
            const _stop = py_len(candidates);
            const _step = 1;
            for (let _i = _start; (_step > 0) ? _i < _stop : _i > _stop; _i += _step) {
                i = _i;
                dest = this.calculate_engagement_position(vehicle_coords, target_coords, desired_range, py_get(candidates, i));
                if (py_bool((math_2d.get_distance(vehicle_coords, dest) >= this.min_reposition_move))) {
                    return [dest, i];
                }
            }
        }

        // last resort: ring point opposite our current bearing
        dest = this.calculate_engagement_position(vehicle_coords, target_coords, desired_range, (180 * sign));
        if (py_bool((math_2d.get_distance(vehicle_coords, dest) < this.min_reposition_move))) {
            dest = math_2d.randomize_coordinates(py_list(target_coords), desired_range);
        }
        return [dest, start];
    }

    create_vehicle_order_for_target(target_or_coords: any, desired_range: any = null, angle_offset_deg: any = 0, dest_coords: any = null) {
        // create vehicle order to position for engagement at a standoff from target.
        //
        //         desired_range: distance from the target to stop at. If None, uses a medium
        //         close-with band suitable for direct-fire 'need to get closer' cases
        //         (pen tables: ~2000 GU ≈ 1000m). For indirect fire, pass a value derived
        //         from the weapon's max range.
        //         angle_offset_deg: arc off the radial line for flanks / safer approaches.
        //         dest_coords: optional precomputed destination (skips angle/range calc).
        //         Never overrides a commander retreat order.
        //
        //         Returns True if a close-with order is ready to execute (new or existing).
        //         Returns False if blocked (e.g. retreat) so other driver handlers can run.
        //         
        let vehicle: any;
        let mem: any;
        let target_obj: any;
        let target_coords: any;
        let existing: any;
        let d_exist: any;
        let dest: any;
        let closer: any;
        let vehicle_order: any;

        // ---------------------------------------------------------------------------
        vehicle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
        mem = py_get(this.owner.ai.memory, "task_vehicle_crew");
        target_obj = null;
        if (py_bool(py_hasattr(target_or_coords, "world_coords"))) {
            target_obj = target_or_coords;
            target_coords = target_or_coords.world_coords;
        } else {
            target_coords = target_or_coords;
        }
        existing = py_get(mem, "vehicle_order");
        if (py_bool((existing !== null))) {
            if (py_bool(existing.is_retreat)) {
                return false;
            }
            if (py_bool(existing.order_close_with_enemy)) {
                if (py_bool((existing.target_object !== target_obj))) {
                    py_set(mem, "vehicle_order", null);
                } else if (py_bool((existing.world_coords !== null))) {
                    d_exist = math_2d.get_distance(vehicle.world_coords, existing.world_coords);
                    if (py_bool((d_exist >= this.vehicle_arrival_distance))) {
                        return true;
                    }
                    py_set(mem, "vehicle_order", null);
                } else {
                    py_set(mem, "vehicle_order", null);
                }
            }
        }

        if (py_bool((desired_range === null))) {
            desired_range = 2000;
        }

        if (py_bool((dest_coords !== null))) {
            dest = dest_coords;
        } else {
            dest = this.calculate_engagement_position(vehicle.world_coords, target_coords, desired_range, angle_offset_deg);
            // single-offset path (close-distance etc): if no-op, pull closer
            if (py_bool((math_2d.get_distance(vehicle.world_coords, dest) < this.min_reposition_move))) {
                closer = Math.max(800, (desired_range * 0.65));
                dest = this.calculate_engagement_position(vehicle.world_coords, target_coords, closer, angle_offset_deg);
                if (py_bool((math_2d.get_distance(vehicle.world_coords, dest) < this.min_reposition_move))) {
                    dest = math_2d.randomize_coordinates(py_list(target_coords), closer);
                }
            }
        }

        vehicle_order = new VehicleOrder();
        vehicle_order.order_close_with_enemy = true;
        vehicle_order.world_coords = dest;
        vehicle_order.target_object = target_obj;
        if (py_bool(vehicle.ai.is_transport)) {
            vehicle_order.exit_vehicle_when_finished = true;
        }
        py_set(mem, "vehicle_order", vehicle_order);
        return true;
    }

    react_to_hit() {
        let vcrew: any;
        let role: any;
        let vehicle: any;
        let gunner_engaging: any;
        let r: any;
        let g_action: any;
        let forward: any;
        let vehicle_order: any;

        // ---------------------------------------------------------------------------
        vcrew = py_get(this.owner.ai.memory, "task_vehicle_crew");
        role = py_get(vcrew, "vehicle_role");
        vehicle = role.vehicle;
        if (py_bool((py_mapping_get(vcrew, "vehicle_order") === null))) {
            if (py_bool(py_in([VehicleCrewAction.IDLE, VehicleCrewAction.WAITING, VehicleCrewAction.WAITING_AT_DESTINATION, VehicleCrewAction.NONE], py_mapping_get(vcrew, "current_action")))) {
                gunner_engaging = false;
                for (r of py_iter(vehicle.ai.vehicle_crew)) {
                    if (py_bool((((_t: any) => py_bool(_t) ? (r.is_gunner) : _t)(r.role_occupied)))) {
                        g_action = py_mapping_get(py_mapping_get(r.human.ai.memory, "task_vehicle_crew", {}), "current_action");
                        if (py_bool(py_eq(g_action, VehicleCrewAction.ENGAGING))) {
                            gunner_engaging = true;
                        }
                        break;
                    }
                }
                if (py_bool(!(py_bool(gunner_engaging)))) {
                    forward = math_2d.calculate_relative_position(vehicle.world_coords, vehicle.rotation_angle, [100, 0]);
                    forward = math_2d.randomize_coordinates(forward, 25);
                    vehicle_order = new VehicleOrder();
                    vehicle_order.order_drive_to_coords = true;
                    vehicle_order.world_coords = forward;
                    py_set(vcrew, "vehicle_order", vehicle_order);
                }
            }
        }
    }

    think() {
        let vehicle: any;
        let commander_role: any;
        let gunner_role: any;

        // ---------------------------------------------------------------------------
        vehicle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;

        const _unpack = this.identify_crew_roles(vehicle);
        commander_role = _unpack[0];
        gunner_role = _unpack[1];

        if (py_bool(this.handle_commander_actions(vehicle, commander_role, gunner_role))) {
            return;
        }

        // adopt commander retreat before gunner can issue close-with positioning
        if (py_bool(this.adopt_retreat_order(vehicle))) {
            return;
        }

        // no-commander driver self-preservation - get out of danger
        if (py_bool(this.handle_flee_combat(vehicle, commander_role, gunner_role))) {
            return;
        }

        if (py_bool(this.handle_gunner_actions(vehicle, gunner_role))) {
            return;
        }

        if (py_bool(py_eq(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action"), VehicleCrewAction.ROTATING))) {
            return;
        }

        if (py_bool(this.handle_driver_decisions(vehicle, commander_role, gunner_role))) {
            return;
        }

        if (py_bool(this.handle_passenger_loading(vehicle))) {
            return;
        }

        if (py_bool(this.handle_vehicle_orders(vehicle))) {
            return;
        }

        if (py_bool(this.handle_out_of_ammo(vehicle))) {
            return;
        }

        if (py_bool(this.handle_squad_leader_distance(vehicle))) {
            return;
        }

        this.handle_default_behavior(vehicle);
    }

    identify_crew_roles(vehicle: any) {
        let commander_role: any;
        let gunner_role: any;
        let role: any;

        commander_role = null;
        gunner_role = null;

        for (role of py_iter(vehicle.ai.vehicle_crew)) {
            if (py_bool(role.role_occupied)) {
                if (py_bool(role.is_commander)) {
                    commander_role = role;
                }
                if (py_bool(role.is_gunner)) {
                    if (py_bool((((_t: any) => py_bool(_t) ? (py_getattr(role.turret.ai, "primary_turret", false, true)) : _t)((((_t: any) => py_bool(_t) ? (role.turret.ai) : _t)(role.turret)))))) {
                        gunner_role = role;
                    }
                }
            }
        }

        return [commander_role, gunner_role];
    }

    handle_commander_actions(vehicle: any, commander_role: any, gunner_role: any = null) {
        let commander_mem: any;
        let current_action: any;
        let gunner_action: any;
        let rotation_required: any;
        let v: any;
        let current_angle: any;
        let desired_angle: any;
        let diff: any;
        let mem: any;
        let was_rotating: any;

        if (py_bool(!(py_bool(commander_role)))) {
            return false;
        }

        commander_mem = py_get(commander_role.human.ai.memory, "task_vehicle_crew");
        current_action = py_get(commander_mem, "current_action");

        if (py_bool(py_eq(current_action, VehicleCrewAction.WAITING_FOR_ROTATE))) {
            if (py_bool(gunner_role)) {
                gunner_action = py_get(py_get(gunner_role.human.ai.memory, "task_vehicle_crew"), "current_action");
                if (py_bool(py_in([VehicleCrewAction.WAITING_FOR_BETTER_ANGLE, VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE, VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION], gunner_action))) {
                    return false;
                }
            }
            // dual-role commander/gunner: WAITING_FOR_ROTATE may be from gunner
            // (needs target) rather than commander hull-face (needs calculated_vehicle_angle).
            // only handle the commander form here; gunner form falls through to handle_gunner_actions.
            rotation_required = py_mapping_get(commander_mem, "calculated_vehicle_angle");
            if (py_bool((rotation_required === null))) {
                return false;
            }
            v = vehicle.rotation_angle;
            current_angle = math_2d.get_normalized_angle(v);
            desired_angle = math_2d.get_normalized_angle(rotation_required);
            diff = (py_mod(((desired_angle - current_angle) + 180), 360) - 180);
            if (py_bool((Math.abs(diff) <= 6))) {
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WAITING);
                vehicle.ai.brake_power = 1;
                vehicle.ai.throttle = 0;
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(0.5, 2.0));
                return true;
            }
            mem = py_get(this.owner.ai.memory, "task_vehicle_crew");
            was_rotating = py_eq(py_get(mem, "current_action"), VehicleCrewAction.ROTATING);
            py_set(mem, "calculated_vehicle_angle", rotation_required);
            py_set(mem, "current_action", VehicleCrewAction.ROTATING);
            if (py_bool(!(py_bool(was_rotating)))) {
                py_set(mem, "rotate_start_time", this.owner.world.world_seconds);
            }
            return true;
        }

        return false;
    }

    handle_gunner_actions(vehicle: any, gunner_role: any) {
        let current_action: any;
        let target: any;
        let rotation_required: any;
        let fire_mission: any;
        let weapon: any;
        let max_range: any;
        let min_range: any;
        let desired_range: any;
        let dist: any;
        let angle_offset: any;
        let mem: any;
        let sign: any;
        let attempt: any;
        let dest: any;
        let used: any;

        if (py_bool(!(py_bool(gunner_role)))) {
            return false;
        }

        current_action = py_get(py_get(gunner_role.human.ai.memory, "task_vehicle_crew"), "current_action");

        // clear flank escalation once gunner is no longer asking for angle
        if (py_bool(!(py_eq(current_action, VehicleCrewAction.WAITING_FOR_BETTER_ANGLE)))) {
            py_mapping_pop(py_get(this.owner.ai.memory, "task_vehicle_crew"), "flank_attempt", null, true);
        }

        if (py_bool(gunner_role.turret.ai.primary_weapon)) {
            if (py_bool(py_in([VehicleCrewAction.RELOADING_PRIMARY, VehicleCrewAction.RELOADING_COAX, VehicleCrewAction.ENGAGING, VehicleCrewAction.CLEARING_JAM], current_action))) {
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WAITING);
                vehicle.ai.brake_power = 1;
                vehicle.ai.throttle = 0;
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(1, 5.0));
                return true;
            }
        } else {
            log.add_data("error", `turret ${py_str(gunner_role.turret.name)} does not have a primary weapon`, true);
            return true;
        }

        if (py_bool(py_eq(current_action, VehicleCrewAction.WAITING_FOR_ROTATE))) {
            target = py_get(py_get(gunner_role.human.ai.memory, "task_vehicle_crew"), "target");
            if (py_bool((target !== null))) {
                rotation_required = math_2d.get_rotation(vehicle.world_coords, target.world_coords);
                this.check_rotation_required(rotation_required);
                return true;
            }
        }

        if (py_bool(py_eq(current_action, VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION))) {
            if (py_bool(py_get(py_get(gunner_role.human.ai.memory, "task_vehicle_crew"), "fire_missions"))) {
                fire_mission = py_get(py_get(py_get(gunner_role.human.ai.memory, "task_vehicle_crew"), "fire_missions"), 0);
                rotation_required = math_2d.get_rotation(vehicle.world_coords, fire_mission.world_coords);
                this.check_rotation_required(rotation_required);
                return true;
            }
        }

        if (py_bool(py_eq(current_action, VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION))) {
            if (py_bool(py_get(py_get(gunner_role.human.ai.memory, "task_vehicle_crew"), "fire_missions"))) {
                fire_mission = py_get(py_get(py_get(gunner_role.human.ai.memory, "task_vehicle_crew"), "fire_missions"), 0);
                weapon = gunner_role.turret.ai.primary_weapon;
                max_range = (((_t: any) => py_bool(_t) ? _t : (2000))((((_t: any) => py_bool(_t) ? _t : (weapon.ai.range))(weapon.ai.indirect_range))));
                min_range = (((_t: any) => py_bool(_t) ? _t : (0))(weapon.ai.minimum_range));
                // sit well inside max range so small movement / scatter still works
                desired_range = (max_range * 0.7);
                if (py_bool((min_range > 0))) {
                    desired_range = Math.max(desired_range, (min_range * 1.2));
                    desired_range = Math.min(desired_range, (max_range * 0.9));
                }
                if (py_bool(this.create_vehicle_order_for_target(fire_mission.world_coords, desired_range))) {
                    this.think_vehicle_order();
                    return true;
                }
                // blocked (e.g. retreat) - let later handlers run
                return false;
            }
        }

        if (py_bool(py_eq(current_action, VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE))) {
            target = py_get(py_get(gunner_role.human.ai.memory, "task_vehicle_crew"), "target");
            if (py_bool((target !== null))) {
                dist = math_2d.get_distance(vehicle.world_coords, target.world_coords);
                desired_range = Math.min(2000, Math.max(1200, (dist * 0.55)));
                angle_offset = (55 * this.flank_sign_for_pair(vehicle, target.world_coords));
                if (py_bool(this.create_vehicle_order_for_target(target, desired_range, angle_offset))) {
                    this.think_vehicle_order();
                    return true;
                }
                return false;
            } else {
                log.add_data("debug", `driver: gunner waiting for close distance but target is None`, false);
            }
        }

        if (py_bool(py_eq(current_action, VehicleCrewAction.WAITING_FOR_BETTER_ANGLE))) {
            if (py_bool(vehicle.ai.is_towed_gun)) {
                vehicle.ai.brake_power = 1;
                vehicle.ai.throttle = 0;
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WAITING);
                return true;
            }
            target = py_get(py_get(gunner_role.human.ai.memory, "task_vehicle_crew"), "target");
            if (py_bool((target !== null))) {
                dist = math_2d.get_distance(vehicle.world_coords, target.world_coords);
                if (py_bool((dist > 3500))) {
                    desired_range = 2800;
                } else {
                    desired_range = Math.max(1500, Math.min(dist, 3500));
                }
                mem = py_get(this.owner.ai.memory, "task_vehicle_crew");
                sign = this.flank_sign_for_pair(vehicle, target.world_coords);
                attempt = py_mapping_get(mem, "flank_attempt", 0);
                const _unpack = this.pick_reposition_destination(vehicle.world_coords, target.world_coords, desired_range, sign, attempt);
                dest = _unpack[0];
                used = _unpack[1];
                py_set(mem, "flank_attempt", used);
                if (py_bool(this.create_vehicle_order_for_target(target, desired_range, 0, dest))) {
                    this.think_vehicle_order();
                    return true;
                }
                return false;
            } else {
                log.add_data("debug", "driver: gunner waiting for better angle but target is None", false);
            }
        }

        return false;
    }

    handle_driver_decisions(vehicle: any, commander_role: any, gunner_role: any) {
        let has_targets: any;
        let role: any;
        let target: any;
        let distance_to_target: any;
        let spawn_coords: any;
        let vehicle_order: any;

        if (py_bool((((_t: any) => py_bool(_t) ? _t : (gunner_role))(commander_role)))) {
            return false;
        }

        has_targets = (((_t: any) => py_bool(_t) ? _t : ((py_len(this.owner.ai.vehicle_targets) > 0)))((py_len(this.owner.ai.human_targets) > 0)));

        if (py_bool(!(py_bool(has_targets)))) {
            return false;
        }

        if (py_bool((this.owner.ai.morale_check() === false))) {
            this.owner.ai.speak("I'm out! This vehicle is useless without a gunner!");
            this.owner.ai.switch_task_exit_vehicle();
            return true;
        }

        for (role of py_iter(vehicle.ai.vehicle_crew)) {
            if (py_bool((role.role_occupied === false))) {
                if (py_bool((((_t: any) => py_bool(_t) ? (role.turret) : _t)(role.is_gunner)))) {
                    this.owner.ai.switch_task_vehicle_crew(vehicle, null);
                    return true;
                }
            }
        }

        target = null;
        if (py_bool(this.owner.ai.human_targets)) {
            target = py_get(this.owner.ai.human_targets, 0);
        } else if (py_bool(this.owner.ai.vehicle_targets)) {
            target = py_get(this.owner.ai.vehicle_targets, 0);
        }

        if (py_bool(target)) {
            distance_to_target = math_2d.get_distance(vehicle.world_coords, target.world_coords);
            if (py_bool((distance_to_target < 1500))) {
                this.owner.ai.speak("Too close! Jumping out!");
                this.owner.ai.switch_task_exit_vehicle();
                return true;
            }
        }

        if (py_bool((((_t: any) => py_bool(_t) ? _t : (vehicle.ai.vehicle_out_of_ammo))(vehicle.ai.is_transport)))) {
            this.owner.ai.switch_task_exit_vehicle();
            return true;
        }

        spawn_coords = this.owner.ai.squad.faction_tactical.spawn_location;
        vehicle_order = new VehicleOrder();
        vehicle_order.order_drive_to_coords = true;
        vehicle_order.world_coords = math_2d.randomize_coordinates(spawn_coords, 100);
        vehicle_order.exit_vehicle_when_finished = true;
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order", vehicle_order);
        return true;
    }

    handle_flee_combat(vehicle: any, commander_role: any, gunner_role: any) {
        // no-commander driver self-preservation: pull the vehicle out of danger.
        //
        //         Only activates when there is no crewed commander, so it never overrides
        //         tactical decisions. Yields while a gunner is actively engaging (let it
        //         fight) and while an empty gunner seat is available (the driver would
        //         rather take the gun than flee). Otherwise, if morale fails or a close
        //         threat is pressing, drive away to friendly spawn and keep the crew.
        //         
        let role: any;
        let has_targets: any;
        let should_flee: any;
        let target: any;
        let d: any;
        let spawn_coords: any;
        let distance_to_spawn: any;
        let fallback_fraction: any;
        let fallback_distance: any;
        let flee_direction: any;
        let flee_destination: any;
        let vehicle_order: any;

        if (py_bool(commander_role)) {
            return false;
        }

        // let an engaging gunner keep fighting instead of pulling it out
        if (py_bool(gunner_role)) {
            if (py_bool(py_in([VehicleCrewAction.ENGAGING], py_get(py_get(gunner_role.human.ai.memory, "task_vehicle_crew"), "current_action")))) {
                return false;
            }
        }

        // prefer to take an open gunner seat and fight over fleeing
        for (role of py_iter(vehicle.ai.vehicle_crew)) {
            if (py_bool((((_t: any) => py_bool(_t) ? (role.is_gunner) : _t)((role.role_occupied === false))))) {
                return false;
            }
        }

        has_targets = (((_t: any) => py_bool(_t) ? _t : ((py_len(this.owner.ai.vehicle_targets) > 0)))((py_len(this.owner.ai.human_targets) > 0)));
        if (py_bool(!(py_bool(has_targets)))) {
            return false;
        }

        // a driver alone can't fight back, so clear out on morale failure or
        // when a threat closes too far in.
        should_flee = false;
        if (py_bool((this.owner.ai.morale_check() === false))) {
            should_flee = true;
        } else {
            for (target of py_iter(py_slice(this.owner.ai.human_targets, null, 3))) {
                d = math_2d.get_distance(vehicle.world_coords, target.world_coords);
                if (py_bool((d < 700))) {
                    should_flee = true;
                    break;
                }
            }
            if (py_bool(!(py_bool(should_flee)))) {
                for (target of py_iter(py_slice(this.owner.ai.vehicle_targets, null, 3))) {
                    d = math_2d.get_distance(vehicle.world_coords, target.world_coords);
                    if (py_bool((d < 1200))) {
                        should_flee = true;
                        break;
                    }
                }
            }
        }

        if (py_bool(!(py_bool(should_flee)))) {
            return false;
        }

        // don't fight an existing order - keep driving it rather than re-issuing
        if (py_bool((py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order") !== null))) {
            return false;
        }

        spawn_coords = this.owner.ai.squad.faction_tactical.spawn_location;
        if (py_bool((spawn_coords === null))) {
            return false;
        }

        // don't run all the way home - just pull back a random 1/3 to 1/2 of
        // the way toward spawn (roughly the direction we came from)
        distance_to_spawn = math_2d.get_distance(vehicle.world_coords, spawn_coords);
        if (py_bool((distance_to_spawn < 1))) {
            return false;
        }

        fallback_fraction = random.uniform((1.0 / 3.0), (1.0 / 2.0));
        fallback_distance = (distance_to_spawn * fallback_fraction);
        flee_direction = math_2d.get_normalized([(py_get(spawn_coords, 0) - py_get(vehicle.world_coords, 0)), (py_get(spawn_coords, 1) - py_get(vehicle.world_coords, 1))]);
        flee_destination = math_2d.moveAlongVector(fallback_distance, vehicle.world_coords, flee_direction, 1);

        vehicle_order = new VehicleOrder();
        vehicle_order.order_drive_to_coords = true;
        vehicle_order.world_coords = flee_destination;
        vehicle_order.exit_vehicle_when_finished = false;
        // mark as retreat so the gunner won't re-issue a close-with order
        // and adopt_retreat_order will keep driving it
        vehicle_order.is_retreat = true;
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order", vehicle_order);

        this.owner.ai.speak("No commander - getting us out of here!");
        this.owner.ai.add_journal_entry(`Fleeing ${py_str(vehicle.name)} due to threat`);
        return true;
    }

    handle_passenger_loading(vehicle: any) {
        let b: any;

        if (py_bool(vehicle.ai.check_if_vehicle_is_full())) {
            return false;
        }

        for (b of py_iter(this.owner.ai.squad.faction_tactical.allied_humans)) {
            if (py_bool(py_in(b.ai.memory, "task_enter_vehicle"))) {
                if (py_bool((vehicle === py_get(py_get(b.ai.memory, "task_enter_vehicle"), "vehicle")))) {
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(0.8, 1));
                    vehicle.ai.brake_power = 1;
                    vehicle.ai.throttle = 0;
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WAITING_FOR_PASSENGERS);
                    return true;
                }
            }
        }

        return false;
    }

    adopt_retreat_order(vehicle: any) {
        // pull a commander/crew retreat order onto the driver and execute it.
        //
        //         Must run before gunner close-with so retreat is never skipped for a frame.
        //         
        let driver_order: any;
        let role: any;
        let crew_order: any;

        driver_order = py_mapping_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order");
        if (py_bool((((_t: any) => py_bool(_t) ? (driver_order.is_retreat) : _t)((driver_order !== null))))) {
            this.think_vehicle_order();
            return true;
        }

        for (role of py_iter(vehicle.ai.vehicle_crew)) {
            if (py_bool(!(py_bool(role.role_occupied)))) {
                continue;
            }
            crew_order = py_mapping_get(py_get(role.human.ai.memory, "task_vehicle_crew"), "vehicle_order");
            if (py_bool((((_t: any) => py_bool(_t) ? (crew_order.is_retreat) : _t)((crew_order !== null))))) {
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order", crew_order);
                py_set(py_get(role.human.ai.memory, "task_vehicle_crew"), "vehicle_order", null);
                this.think_vehicle_order();
                return true;
            }
        }

        return false;
    }

    handle_vehicle_orders(vehicle: any) {
        let role: any;

        if (py_bool((py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order") !== null))) {
            this.think_vehicle_order();
            return true;
        }

        for (role of py_iter(vehicle.ai.vehicle_crew)) {
            if (py_bool(role.role_occupied)) {
                if (py_bool((py_get(py_get(role.human.ai.memory, "task_vehicle_crew"), "vehicle_order") !== null))) {
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order", py_get(py_get(role.human.ai.memory, "task_vehicle_crew"), "vehicle_order"));
                    py_set(py_get(role.human.ai.memory, "task_vehicle_crew"), "vehicle_order", null);
                    return true;
                }
            }
        }

        return false;
    }

    handle_out_of_ammo(vehicle: any) {
        let spawn_coords: any;
        let distance_to_spawn: any;
        let role: any;
        let vehicle_order: any;

        if (py_bool(!(py_bool((((_t: any) => py_bool(_t) ? (py_eq(vehicle.ai.is_transport, false)) : _t)(vehicle.ai.vehicle_out_of_ammo)))))) {
            return false;
        }

        spawn_coords = this.owner.ai.squad.faction_tactical.spawn_location;
        distance_to_spawn = math_2d.get_distance(vehicle.world_coords, spawn_coords);

        if (py_bool((distance_to_spawn < 300))) {
            for (role of py_iter(vehicle.ai.vehicle_crew)) {
                if (py_bool(role.role_occupied)) {
                    role.human.ai.switch_task_exit_vehicle();
                }
            }
        } else {
            vehicle_order = new VehicleOrder();
            vehicle_order.order_drive_to_coords = true;
            vehicle_order.world_coords = math_2d.randomize_coordinates(spawn_coords, 100);
            vehicle_order.exit_vehicle_when_finished = true;
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order", vehicle_order);
        }

        return true;
    }

    handle_squad_leader_distance(vehicle: any) {
        let distance_to_squad_lead: any;
        let vehicle_order: any;

        if (py_bool((this.owner.ai.squad.squad_leader === null))) {
            return false;
        }

        distance_to_squad_lead = math_2d.get_distance(this.owner.world_coords, this.owner.ai.squad.squad_leader.world_coords);

        if (py_bool((distance_to_squad_lead <= this.owner.ai.squad.max_distance_vehicle))) {
            return false;
        }

        vehicle_order = new VehicleOrder();
        vehicle_order.order_drive_to_coords = true;
        vehicle_order.world_coords = copy(this.owner.ai.squad.squad_leader.world_coords);
        if (py_bool(vehicle.ai.is_transport)) {
            vehicle_order.exit_vehicle_when_finished = true;
        }
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order", vehicle_order);
        return true;
    }

    handle_default_behavior(vehicle: any) {
        let crew_squad_lead: any;
        let role: any;

        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WAITING_AT_DESTINATION);
        vehicle.ai.brake_power = 1;
        vehicle.ai.throttle = 0;

        if (py_bool(!(py_bool(vehicle.ai.is_transport)))) {
            return;
        }

        crew_squad_lead = false;
        for (role of py_iter(vehicle.ai.vehicle_crew)) {
            if (py_bool(role.role_occupied)) {
                if (py_bool(py_eq(role.human.ai.squad.squad_leader, role.human))) {
                    crew_squad_lead = true;
                    break;
                }
            }
        }

        if (py_bool(crew_squad_lead)) {
            return;
        }

        for (role of py_iter(vehicle.ai.vehicle_crew)) {
            if (py_bool(role.role_occupied)) {
                role.human.ai.switch_task_exit_vehicle();
            }
        }
    }

}
