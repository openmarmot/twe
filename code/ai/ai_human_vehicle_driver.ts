/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : vehicle driver code
 */

import { py_id } from "../ts_compat/py_runtime.js";

import * as random from "../ts_compat/random.js";
import { copy } from "../ts_compat/copy.js";
import { VehicleCrewAction } from "./ai_human_vehicle_crew_action.js";
import * as math_2d from "../engine/math_2d.js";
import * as log from "../engine/log.js";
import { VehicleOrder } from "../engine/vehicle_order.js";

// JS % keeps the dividend's sign. Angle wrap uses a positive divisor, and a
// negative remainder would steer the long way around.
function positive_remainder(a: number, b: number): number {
    const r = a % b;
    if (r !== 0 && r < 0) {
        return r + b;
    }
    return r;
}

// dict.get: a stored 0, false, "", or null is a value, not a missing key.
function has_own(obj: any, key: string): boolean {
    return Object.prototype.hasOwnProperty.call(obj, key);
}

function mapping_get(obj: any, key: string, default_value: any = null): any {
    if (has_own(obj, key)) {
        return obj[key];
    }
    return default_value;
}

function signed_angle_delta(desired_angle: number, current_angle: number): number {
    return positive_remainder((desired_angle - current_angle) + 180, 360) - 180;
}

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
        // ---------------------------------------------------------------------------
        const vehicle = this.owner.ai.memory.task_vehicle_crew.vehicle_role.vehicle;
        vehicle.ai.throttle = 0;
        vehicle.ai.brake_power = 1;

        const current_action = this.owner.ai.memory.task_vehicle_crew.current_action;
        if (current_action === VehicleCrewAction.DRIVING) {
            const calculated_distance = this.owner.ai.memory.task_vehicle_crew.calculated_distance_to_target;
            const calculated_vehicle_angle = this.owner.ai.memory.task_vehicle_crew.calculated_vehicle_angle;

            // initial throttle settings
            if (calculated_distance < 150) {
                vehicle.ai.throttle = 0;
                vehicle.ai.brake_power = 1;
            } else if (calculated_distance < 300) {
                vehicle.ai.throttle = 0.5;
                vehicle.ai.brake_power = 0;
            } else {
                vehicle.ai.throttle = 1;
                vehicle.ai.brake_power = 0;
            }

            // Normalize both angles to [0, 360)
            const current_angle = math_2d.get_normalized_angle(vehicle.rotation_angle);
            const desired_angle = math_2d.get_normalized_angle(calculated_vehicle_angle);

            // Compute shortest signed difference (-180 to +180)
            const diff = signed_angle_delta(desired_angle, current_angle);

            // If close enough, snap to exact angle and neutral steering
            if (Math.abs(diff) <= 4) {
                vehicle.ai.handle_steer_neutral();
                vehicle.rotation_angle = desired_angle;
                vehicle.ai.update_heading();
            } else if (diff > 0) {
                vehicle.ai.handle_steer_left();
                // helps turn faster
                if (vehicle.ai.throttle > 0.5) {
                    vehicle.ai.throttle = 0.5;
                }
            } else {
                vehicle.ai.handle_steer_right();
                // helps turn faster
                if (vehicle.ai.throttle > 0.5) {
                    vehicle.ai.throttle = 0.5;
                }
            }

            return;
        }

        if (current_action === VehicleCrewAction.ROTATING) {
            const calculated_vehicle_angle = this.owner.ai.memory.task_vehicle_crew.calculated_vehicle_angle;

            const mem = this.owner.ai.memory.task_vehicle_crew;
            if (!has_own(mem, "rotate_start_time")) {
                mem.rotate_start_time = this.owner.world.world_seconds;
            }

            if (vehicle.ai.current_speed === 0) {
                vehicle.ai.throttle = 0.6;
                vehicle.ai.brake_power = 0.8;
            } else if (vehicle.ai.current_speed > 12) {
                vehicle.ai.throttle = 0;
                vehicle.ai.brake_power = 0.9;
            } else {
                vehicle.ai.throttle = 0.35;
                vehicle.ai.brake_power = 0.5;
            }

            // Normalize both angles to [0, 360)
            const current_angle = math_2d.get_normalized_angle(vehicle.rotation_angle);
            const desired_angle = math_2d.get_normalized_angle(calculated_vehicle_angle);

            // Compute shortest signed difference (-180 to +180)
            const diff = signed_angle_delta(desired_angle, current_angle);

            // If close enough, snap to exact angle and stop
            if (Math.abs(diff) <= 6) {
                vehicle.ai.handle_steer_neutral();
                vehicle.rotation_angle = desired_angle;
                vehicle.ai.update_heading();
                vehicle.ai.throttle = 0;
                vehicle.ai.brake_power = 1;
                delete mem.rotate_start_time;
                // this action is now done
                this.owner.ai.memory.task_vehicle_crew.current_action = VehicleCrewAction.IDLE;
            } else {
                if (diff > 0) {
                    vehicle.ai.handle_steer_left();
                } else {
                    vehicle.ai.handle_steer_right();
                }

                // stuck escape hatch for heavy / high-resistance cases
                const elapsed = this.owner.world.world_seconds - mapping_get(mem, "rotate_start_time", 0);
                if (elapsed > 5.0) {
                    vehicle.ai.throttle = Math.max(vehicle.ai.throttle, 0.65);
                    vehicle.ai.brake_power = Math.min(vehicle.ai.brake_power, 0.3);
                }
                if (elapsed > 10.0 && Math.abs(diff) > 8) {
                    vehicle.ai.handle_steer_neutral();
                    vehicle.ai.throttle = 0;
                    vehicle.ai.brake_power = 1;
                    delete mem.rotate_start_time;
                    this.owner.ai.memory.task_vehicle_crew.current_action = VehicleCrewAction.IDLE;
                }
            }
        }
    }

    think_vehicle_order() {
        // think about the drivers current vehicle order
        // ---------------------------------------------------------------------------
        const order = this.owner.ai.memory.task_vehicle_crew.vehicle_order;
        const vehicle = this.owner.ai.memory.task_vehicle_crew.vehicle_role.vehicle;
        if (order.order_drive_to_coords || order.order_close_with_enemy) {
            const distance = math_2d.get_distance(vehicle.world_coords, order.world_coords);
            if (distance < this.vehicle_arrival_distance && vehicle.ai.current_speed < 10) {
                const mem = this.owner.ai.memory.task_vehicle_crew;
                mem.current_action = VehicleCrewAction.WAITING;
                vehicle.ai.brake_power = 1;
                vehicle.ai.throttle = 0;

                if (order.exit_vehicle_when_finished) {
                    if (vehicle.ai.is_transport) {
                        for (const role of vehicle.ai.vehicle_crew) {
                            if (role.role_occupied) {
                                role.human.ai.switch_task_exit_vehicle();
                            }
                        }
                    }
                }
                // this will also clear out any vehicle_orders they had

                // next better-angle request should escalate flank (same geometry
                // would no-op and leave gunner stuck advertising the wait)
                if (order.order_close_with_enemy) {
                    mem.flank_attempt = mapping_get(mem, "flank_attempt", 0) + 1;
                }

                // delete the order
                mem.vehicle_order = null;

                return;
            }
            // default
            this.think_drive_to_destination(order.world_coords, distance);
            return;
        }
        if (order.order_tow_object) {
            return;
        }
    }

    think_drive_to_destination(destination: any, distance: any) {
        // perform actions necessary to start driving somewhere
        // ---------------------------------------------------------------------------
        const vehicle = this.owner.ai.memory.task_vehicle_crew.vehicle_role.vehicle;

        const rotation = math_2d.get_rotation(vehicle.world_coords, destination);
        this.owner.ai.memory.task_vehicle_crew.current_action = VehicleCrewAction.DRIVING;
        this.owner.ai.memory.task_vehicle_crew.calculated_distance_to_target = distance;
        this.owner.ai.memory.task_vehicle_crew.calculated_vehicle_angle = rotation;
        // turn engines on
        // could do smarter checks here once engines have more stats
        let need_start = false;
        for (const b of vehicle.ai.engines) {
            if (b.ai.engine_on === false) {
                need_start = true;
                break;
            }
        }
        if (need_start) {
            const fuel = vehicle.ai.read_fuel_gauge();
            const current_fuel = fuel[0];
            const max_fuel = fuel[1];
            if (current_fuel > 0) {
                vehicle.ai.handle_start_engines();
            } else {
                if (max_fuel === 0) {
                    log.add_data("warn", `ai_human_vehicle think_drive_to_destination max_fuel==0 for vehicle ${vehicle.name}`, true);
                }

                // out of fuel.
                // disable the vehicle for now. in the future we will want to try and get fuel and refuel
                vehicle.ai.vehicle_disabled = true;
            }
        }
    }

    check_rotation_required(rotation_required: any) {
        // handle common rotation logic
        // ---------------------------------------------------------------------------
        const vehicle = this.owner.ai.memory.task_vehicle_crew.vehicle_role.vehicle;
        const fuel = vehicle.ai.read_fuel_gauge();
        const current_fuel = fuel[0];
        const max_fuel = fuel[1];
        if (current_fuel === 0 && max_fuel > 0) {
            log.add_data("warn", `ai_human_vehicle.think_vehicle_role_driver waiting for driver ${this.owner.name}  to rotate ${vehicle.name} and out of fuel, marking vehicle disabled`, true);
            vehicle.ai.vehicle_disabled = true;
            return;
        }

        const current_angle = math_2d.get_normalized_angle(vehicle.rotation_angle);
        const desired_angle = math_2d.get_normalized_angle(rotation_required);
        const diff = signed_angle_delta(desired_angle, current_angle);
        if (Math.abs(diff) <= 6) {
            this.owner.ai.memory.task_vehicle_crew.current_action = VehicleCrewAction.WAITING;
            vehicle.ai.brake_power = 1;
            vehicle.ai.throttle = 0;
            this.owner.ai.memory.task_vehicle_crew.think_interval = random.uniform(0.5, 2.0);
            return;
        }
        // default
        const mem = this.owner.ai.memory.task_vehicle_crew;
        const was_rotating = mem.current_action === VehicleCrewAction.ROTATING;
        mem.calculated_vehicle_angle = rotation_required;
        mem.current_action = VehicleCrewAction.ROTATING;
        // start the rotation stopwatch when (re)entering ROTATING, but keep it
        // running while already rotating so the action() stuck-escape (elapsed
        // > 10s) can fire instead of being reset on every think.
        if (!was_rotating) {
            mem.rotate_start_time = this.owner.world.world_seconds;
        }
        return;
    }

    flank_sign_for_pair(vehicle: any, target_coords: any) {
        // stable left/right split so multiple friendlies do not all arc the same way.
        // py_id stays: the parity bit needs the process-wide id, not a fresh
        // counter, or a vehicle's flank side flips once anything else has
        // taken an id.
        // ---------------------------------------------------------------------------
        const key = py_id(vehicle) + Math.trunc(target_coords[0]) + Math.trunc(target_coords[1]);
        if (key % 2 === 0) {
            return 1;
        }
        return -1;
    }

    calculate_engagement_position(vehicle_coords: any, target_coords: any, desired_range: any, angle_offset_deg: any = 0) {
        // point near the target at desired_range, optionally rotated off the radial line.
        //
        //         angle_offset_deg: degrees to rotate the vehicle->target bearing around the
        //         target. Non-zero values create an arc approach (flank) instead of driving
        //         straight down the gun line.
        //
        // ---------------------------------------------------------------------------
        const dist = math_2d.get_distance(vehicle_coords, target_coords);
        if (dist < 1.0) {
            return math_2d.randomize_coordinates(target_coords.slice(), desired_range);
        }

        // vector from target toward our current position
        let offset = [vehicle_coords[0] - target_coords[0], vehicle_coords[1] - target_coords[1]];
        if (angle_offset_deg !== 0) {
            offset = math_2d.get_vector_rotation(offset, angle_offset_deg);
        }

        const length = math_2d.get_vector_length(offset);
        if (length < 0.001) {
            return math_2d.randomize_coordinates(target_coords.slice(), desired_range);
        }

        const scale = desired_range / length;
        const dest = [target_coords[0] + (offset[0] * scale), target_coords[1] + (offset[1] * scale)];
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
        // ---------------------------------------------------------------------------
        const angles = [80, 120, 160, 180];
        const candidates = [];
        for (const s of [sign, -sign]) {
            for (const ang of angles) {
                candidates.push(ang * s);
            }
        }

        const start = Math.max(0, Math.min(attempt, candidates.length - 1));
        for (let i = start; i < candidates.length; i++) {
            const dest = this.calculate_engagement_position(vehicle_coords, target_coords, desired_range, candidates[i]);
            if (math_2d.get_distance(vehicle_coords, dest) >= this.min_reposition_move) {
                return [dest, i];
            }
        }

        // last resort: ring point opposite our current bearing
        let dest = this.calculate_engagement_position(vehicle_coords, target_coords, desired_range, 180 * sign);
        if (math_2d.get_distance(vehicle_coords, dest) < this.min_reposition_move) {
            dest = math_2d.randomize_coordinates(target_coords.slice(), desired_range);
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
        // ---------------------------------------------------------------------------
        const vehicle = this.owner.ai.memory.task_vehicle_crew.vehicle_role.vehicle;
        const mem = this.owner.ai.memory.task_vehicle_crew;
        let target_obj = null;
        let target_coords: any;
        if (target_or_coords != null && typeof target_or_coords === "object" && "world_coords" in target_or_coords) {
            target_obj = target_or_coords;
            target_coords = target_or_coords.world_coords;
        } else {
            target_coords = target_or_coords;
        }
        const existing = mem.vehicle_order;
        if (existing !== null) {
            if (existing.is_retreat) {
                return false;
            }
            if (existing.order_close_with_enemy) {
                if (existing.target_object !== target_obj) {
                    mem.vehicle_order = null;
                } else if (existing.world_coords !== null) {
                    const d_exist = math_2d.get_distance(vehicle.world_coords, existing.world_coords);
                    if (d_exist >= this.vehicle_arrival_distance) {
                        return true;
                    }
                    mem.vehicle_order = null;
                } else {
                    mem.vehicle_order = null;
                }
            }
        }

        if (desired_range === null) {
            desired_range = 2000;
        }

        let dest: any;
        if (dest_coords !== null) {
            dest = dest_coords;
        } else {
            dest = this.calculate_engagement_position(vehicle.world_coords, target_coords, desired_range, angle_offset_deg);
            // single-offset path (close-distance etc): if no-op, pull closer
            if (math_2d.get_distance(vehicle.world_coords, dest) < this.min_reposition_move) {
                const closer = Math.max(800, desired_range * 0.65);
                dest = this.calculate_engagement_position(vehicle.world_coords, target_coords, closer, angle_offset_deg);
                if (math_2d.get_distance(vehicle.world_coords, dest) < this.min_reposition_move) {
                    dest = math_2d.randomize_coordinates(target_coords.slice(), closer);
                }
            }
        }

        const vehicle_order = new VehicleOrder();
        vehicle_order.order_close_with_enemy = true;
        vehicle_order.world_coords = dest;
        vehicle_order.target_object = target_obj;
        if (vehicle.ai.is_transport) {
            vehicle_order.exit_vehicle_when_finished = true;
        }
        mem.vehicle_order = vehicle_order;
        return true;
    }

    react_to_hit() {
        const vcrew = this.owner.ai.memory.task_vehicle_crew;
        const role = vcrew.vehicle_role;
        const vehicle = role.vehicle;
        if (mapping_get(vcrew, "vehicle_order") === null) {
            const current_action = mapping_get(vcrew, "current_action");
            if ([VehicleCrewAction.IDLE, VehicleCrewAction.WAITING, VehicleCrewAction.WAITING_AT_DESTINATION, VehicleCrewAction.NONE].includes(current_action)) {
                let gunner_engaging = false;
                for (const r of vehicle.ai.vehicle_crew) {
                    if (r.role_occupied && r.is_gunner) {
                        const crew_mem = mapping_get(r.human.ai.memory, "task_vehicle_crew", {});
                        const g_action = mapping_get(crew_mem, "current_action");
                        if (g_action === VehicleCrewAction.ENGAGING) {
                            gunner_engaging = true;
                        }
                        break;
                    }
                }
                if (!gunner_engaging) {
                    let forward = math_2d.calculate_relative_position(vehicle.world_coords, vehicle.rotation_angle, [100, 0]);
                    forward = math_2d.randomize_coordinates(forward, 25);
                    const vehicle_order = new VehicleOrder();
                    vehicle_order.order_drive_to_coords = true;
                    vehicle_order.world_coords = forward;
                    vcrew.vehicle_order = vehicle_order;
                }
            }
        }
    }

    think() {
        const vehicle = this.owner.ai.memory.task_vehicle_crew.vehicle_role.vehicle;

        const roles = this.identify_crew_roles(vehicle);
        const commander_role = roles[0];
        const gunner_role = roles[1];

        if (this.handle_commander_actions(vehicle, commander_role, gunner_role)) {
            return;
        }

        // adopt commander retreat before gunner can issue close-with positioning
        if (this.adopt_retreat_order(vehicle)) {
            return;
        }

        // no-commander driver self-preservation - get out of danger
        if (this.handle_flee_combat(vehicle, commander_role, gunner_role)) {
            return;
        }

        if (this.handle_gunner_actions(vehicle, gunner_role)) {
            return;
        }

        if (this.owner.ai.memory.task_vehicle_crew.current_action === VehicleCrewAction.ROTATING) {
            return;
        }

        if (this.handle_driver_decisions(vehicle, commander_role, gunner_role)) {
            return;
        }

        if (this.handle_passenger_loading(vehicle)) {
            return;
        }

        if (this.handle_vehicle_orders(vehicle)) {
            return;
        }

        if (this.handle_out_of_ammo(vehicle)) {
            return;
        }

        if (this.handle_squad_leader_distance(vehicle)) {
            return;
        }

        this.handle_default_behavior(vehicle);
    }

    identify_crew_roles(vehicle: any) {
        let commander_role = null;
        let gunner_role = null;

        for (const role of vehicle.ai.vehicle_crew) {
            if (role.role_occupied) {
                if (role.is_commander) {
                    commander_role = role;
                }
                if (role.is_gunner && role.turret && role.turret.ai && role.turret.ai.primary_turret) {
                    gunner_role = role;
                }
            }
        }

        return [commander_role, gunner_role];
    }

    handle_commander_actions(vehicle: any, commander_role: any, gunner_role: any = null) {
        if (!commander_role) {
            return false;
        }

        const commander_mem = commander_role.human.ai.memory.task_vehicle_crew;
        const current_action = commander_mem.current_action;

        if (current_action === VehicleCrewAction.WAITING_FOR_ROTATE) {
            if (gunner_role) {
                const gunner_action = gunner_role.human.ai.memory.task_vehicle_crew.current_action;
                if ([VehicleCrewAction.WAITING_FOR_BETTER_ANGLE, VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE, VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION].includes(gunner_action)) {
                    return false;
                }
            }
            // dual-role commander/gunner: WAITING_FOR_ROTATE may be from gunner
            // (needs target) rather than commander hull-face (needs calculated_vehicle_angle).
            // only handle the commander form here; gunner form falls through to handle_gunner_actions.
            const rotation_required = mapping_get(commander_mem, "calculated_vehicle_angle");
            if (rotation_required === null) {
                return false;
            }
            const current_angle = math_2d.get_normalized_angle(vehicle.rotation_angle);
            const desired_angle = math_2d.get_normalized_angle(rotation_required);
            const diff = signed_angle_delta(desired_angle, current_angle);
            if (Math.abs(diff) <= 6) {
                this.owner.ai.memory.task_vehicle_crew.current_action = VehicleCrewAction.WAITING;
                vehicle.ai.brake_power = 1;
                vehicle.ai.throttle = 0;
                this.owner.ai.memory.task_vehicle_crew.think_interval = random.uniform(0.5, 2.0);
                return true;
            }
            const mem = this.owner.ai.memory.task_vehicle_crew;
            const was_rotating = mem.current_action === VehicleCrewAction.ROTATING;
            mem.calculated_vehicle_angle = rotation_required;
            mem.current_action = VehicleCrewAction.ROTATING;
            if (!was_rotating) {
                mem.rotate_start_time = this.owner.world.world_seconds;
            }
            return true;
        }

        return false;
    }

    handle_gunner_actions(vehicle: any, gunner_role: any) {
        if (!gunner_role) {
            return false;
        }

        const current_action = gunner_role.human.ai.memory.task_vehicle_crew.current_action;

        // clear flank escalation once gunner is no longer asking for angle
        if (current_action !== VehicleCrewAction.WAITING_FOR_BETTER_ANGLE) {
            delete this.owner.ai.memory.task_vehicle_crew.flank_attempt;
        }

        if (gunner_role.turret.ai.primary_weapon) {
            if ([VehicleCrewAction.RELOADING_PRIMARY, VehicleCrewAction.RELOADING_COAX, VehicleCrewAction.ENGAGING, VehicleCrewAction.CLEARING_JAM].includes(current_action)) {
                this.owner.ai.memory.task_vehicle_crew.current_action = VehicleCrewAction.WAITING;
                vehicle.ai.brake_power = 1;
                vehicle.ai.throttle = 0;
                this.owner.ai.memory.task_vehicle_crew.think_interval = random.uniform(1, 5.0);
                return true;
            }
        } else {
            log.add_data("error", `turret ${gunner_role.turret.name} does not have a primary weapon`, true);
            return true;
        }

        if (current_action === VehicleCrewAction.WAITING_FOR_ROTATE) {
            const target = gunner_role.human.ai.memory.task_vehicle_crew.target;
            if (target !== null) {
                const rotation_required = math_2d.get_rotation(vehicle.world_coords, target.world_coords);
                this.check_rotation_required(rotation_required);
                return true;
            }
        }

        if (current_action === VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION) {
            const fire_missions = gunner_role.human.ai.memory.task_vehicle_crew.fire_missions;
            if (fire_missions != null && fire_missions.length > 0) {
                const fire_mission = fire_missions[0];
                const rotation_required = math_2d.get_rotation(vehicle.world_coords, fire_mission.world_coords);
                this.check_rotation_required(rotation_required);
                return true;
            }
        }

        if (current_action === VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION) {
            const fire_missions = gunner_role.human.ai.memory.task_vehicle_crew.fire_missions;
            if (fire_missions != null && fire_missions.length > 0) {
                const fire_mission = fire_missions[0];
                const weapon = gunner_role.turret.ai.primary_weapon;
                const max_range = weapon.ai.indirect_range || weapon.ai.range || 2000;
                const min_range = weapon.ai.minimum_range || 0;
                // sit well inside max range so small movement / scatter still works
                let desired_range = max_range * 0.7;
                if (min_range > 0) {
                    desired_range = Math.max(desired_range, min_range * 1.2);
                    desired_range = Math.min(desired_range, max_range * 0.9);
                }
                if (this.create_vehicle_order_for_target(fire_mission.world_coords, desired_range)) {
                    this.think_vehicle_order();
                    return true;
                }
                // blocked (e.g. retreat) - let later handlers run
                return false;
            }
        }

        if (current_action === VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE) {
            const target = gunner_role.human.ai.memory.task_vehicle_crew.target;
            if (target !== null) {
                const dist = math_2d.get_distance(vehicle.world_coords, target.world_coords);
                const desired_range = Math.min(2000, Math.max(1200, dist * 0.55));
                const angle_offset = 55 * this.flank_sign_for_pair(vehicle, target.world_coords);
                if (this.create_vehicle_order_for_target(target, desired_range, angle_offset)) {
                    this.think_vehicle_order();
                    return true;
                }
                return false;
            } else {
                log.add_data("debug", `driver: gunner waiting for close distance but target is None`, false);
            }
        }

        if (current_action === VehicleCrewAction.WAITING_FOR_BETTER_ANGLE) {
            if (vehicle.ai.is_towed_gun) {
                vehicle.ai.brake_power = 1;
                vehicle.ai.throttle = 0;
                this.owner.ai.memory.task_vehicle_crew.current_action = VehicleCrewAction.WAITING;
                return true;
            }
            const target = gunner_role.human.ai.memory.task_vehicle_crew.target;
            if (target !== null) {
                const dist = math_2d.get_distance(vehicle.world_coords, target.world_coords);
                let desired_range: any;
                if (dist > 3500) {
                    desired_range = 2800;
                } else {
                    desired_range = Math.max(1500, Math.min(dist, 3500));
                }
                const mem = this.owner.ai.memory.task_vehicle_crew;
                const sign = this.flank_sign_for_pair(vehicle, target.world_coords);
                const attempt = mapping_get(mem, "flank_attempt", 0);
                const picked = this.pick_reposition_destination(vehicle.world_coords, target.world_coords, desired_range, sign, attempt);
                const dest = picked[0];
                const used = picked[1];
                mem.flank_attempt = used;
                if (this.create_vehicle_order_for_target(target, desired_range, 0, dest)) {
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
        if (commander_role || gunner_role) {
            return false;
        }

        const has_targets = this.owner.ai.human_targets.length > 0 || this.owner.ai.vehicle_targets.length > 0;

        if (!has_targets) {
            return false;
        }

        if (this.owner.ai.morale_check() === false) {
            this.owner.ai.speak("I'm out! This vehicle is useless without a gunner!");
            this.owner.ai.switch_task_exit_vehicle();
            return true;
        }

        for (const role of vehicle.ai.vehicle_crew) {
            if (role.role_occupied === false) {
                if (role.is_gunner && role.turret) {
                    this.owner.ai.switch_task_vehicle_crew(vehicle, null);
                    return true;
                }
            }
        }

        let target = null;
        if (this.owner.ai.human_targets != null && this.owner.ai.human_targets.length > 0) {
            target = this.owner.ai.human_targets[0];
        } else if (this.owner.ai.vehicle_targets != null && this.owner.ai.vehicle_targets.length > 0) {
            target = this.owner.ai.vehicle_targets[0];
        }

        if (target) {
            const distance_to_target = math_2d.get_distance(vehicle.world_coords, target.world_coords);
            if (distance_to_target < 1500) {
                this.owner.ai.speak("Too close! Jumping out!");
                this.owner.ai.switch_task_exit_vehicle();
                return true;
            }
        }

        if (vehicle.ai.is_transport || vehicle.ai.vehicle_out_of_ammo) {
            this.owner.ai.switch_task_exit_vehicle();
            return true;
        }

        const spawn_coords = this.owner.ai.squad.faction_tactical.spawn_location;
        const vehicle_order = new VehicleOrder();
        vehicle_order.order_drive_to_coords = true;
        vehicle_order.world_coords = math_2d.randomize_coordinates(spawn_coords, 100);
        vehicle_order.exit_vehicle_when_finished = true;
        this.owner.ai.memory.task_vehicle_crew.vehicle_order = vehicle_order;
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
        if (commander_role) {
            return false;
        }

        // let an engaging gunner keep fighting instead of pulling it out
        if (gunner_role) {
            if ([VehicleCrewAction.ENGAGING].includes(gunner_role.human.ai.memory.task_vehicle_crew.current_action)) {
                return false;
            }
        }

        // prefer to take an open gunner seat and fight over fleeing
        for (const role of vehicle.ai.vehicle_crew) {
            if (role.role_occupied === false && role.is_gunner) {
                return false;
            }
        }

        const has_targets = this.owner.ai.human_targets.length > 0 || this.owner.ai.vehicle_targets.length > 0;
        if (!has_targets) {
            return false;
        }

        // a driver alone can't fight back, so clear out on morale failure or
        // when a threat closes too far in.
        let should_flee = false;
        if (this.owner.ai.morale_check() === false) {
            should_flee = true;
        } else {
            for (const target of this.owner.ai.human_targets.slice(0, 3)) {
                const d = math_2d.get_distance(vehicle.world_coords, target.world_coords);
                if (d < 700) {
                    should_flee = true;
                    break;
                }
            }
            if (!should_flee) {
                for (const target of this.owner.ai.vehicle_targets.slice(0, 3)) {
                    const d = math_2d.get_distance(vehicle.world_coords, target.world_coords);
                    if (d < 1200) {
                        should_flee = true;
                        break;
                    }
                }
            }
        }

        if (!should_flee) {
            return false;
        }

        // don't fight an existing order - keep driving it rather than re-issuing
        if (this.owner.ai.memory.task_vehicle_crew.vehicle_order !== null) {
            return false;
        }

        const spawn_coords = this.owner.ai.squad.faction_tactical.spawn_location;
        if (spawn_coords === null) {
            return false;
        }

        // don't run all the way home - just pull back a random 1/3 to 1/2 of
        // the way toward spawn (roughly the direction we came from)
        const distance_to_spawn = math_2d.get_distance(vehicle.world_coords, spawn_coords);
        if (distance_to_spawn < 1) {
            return false;
        }

        const fallback_fraction = random.uniform(1.0 / 3.0, 1.0 / 2.0);
        const fallback_distance = distance_to_spawn * fallback_fraction;
        const flee_direction = math_2d.get_normalized([
            spawn_coords[0] - vehicle.world_coords[0],
            spawn_coords[1] - vehicle.world_coords[1],
        ]);
        const flee_destination = math_2d.moveAlongVector(fallback_distance, vehicle.world_coords, flee_direction, 1);

        const vehicle_order = new VehicleOrder();
        vehicle_order.order_drive_to_coords = true;
        vehicle_order.world_coords = flee_destination;
        vehicle_order.exit_vehicle_when_finished = false;
        // mark as retreat so the gunner won't re-issue a close-with order
        // and adopt_retreat_order will keep driving it
        vehicle_order.is_retreat = true;
        this.owner.ai.memory.task_vehicle_crew.vehicle_order = vehicle_order;

        this.owner.ai.speak("No commander - getting us out of here!");
        this.owner.ai.add_journal_entry(`Fleeing ${vehicle.name} due to threat`);
        return true;
    }

    handle_passenger_loading(vehicle: any) {
        if (vehicle.ai.check_if_vehicle_is_full()) {
            return false;
        }

        for (const b of this.owner.ai.squad.faction_tactical.allied_humans) {
            if (has_own(b.ai.memory, "task_enter_vehicle")) {
                if (vehicle === b.ai.memory.task_enter_vehicle.vehicle) {
                    this.owner.ai.memory.task_vehicle_crew.think_interval = random.uniform(0.8, 1);
                    vehicle.ai.brake_power = 1;
                    vehicle.ai.throttle = 0;
                    this.owner.ai.memory.task_vehicle_crew.current_action = VehicleCrewAction.WAITING_FOR_PASSENGERS;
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
        const driver_order = mapping_get(this.owner.ai.memory.task_vehicle_crew, "vehicle_order");
        if (driver_order !== null && driver_order.is_retreat) {
            this.think_vehicle_order();
            return true;
        }

        for (const role of vehicle.ai.vehicle_crew) {
            if (!role.role_occupied) {
                continue;
            }
            const crew_order = mapping_get(role.human.ai.memory.task_vehicle_crew, "vehicle_order");
            if (crew_order !== null && crew_order.is_retreat) {
                this.owner.ai.memory.task_vehicle_crew.vehicle_order = crew_order;
                role.human.ai.memory.task_vehicle_crew.vehicle_order = null;
                this.think_vehicle_order();
                return true;
            }
        }

        return false;
    }

    handle_vehicle_orders(vehicle: any) {
        if (this.owner.ai.memory.task_vehicle_crew.vehicle_order !== null) {
            this.think_vehicle_order();
            return true;
        }

        for (const role of vehicle.ai.vehicle_crew) {
            if (role.role_occupied) {
                if (role.human.ai.memory.task_vehicle_crew.vehicle_order !== null) {
                    this.owner.ai.memory.task_vehicle_crew.vehicle_order = role.human.ai.memory.task_vehicle_crew.vehicle_order;
                    role.human.ai.memory.task_vehicle_crew.vehicle_order = null;
                    return true;
                }
            }
        }

        return false;
    }

    handle_out_of_ammo(vehicle: any) {
        if (!(vehicle.ai.vehicle_out_of_ammo && vehicle.ai.is_transport === false)) {
            return false;
        }

        const spawn_coords = this.owner.ai.squad.faction_tactical.spawn_location;
        const distance_to_spawn = math_2d.get_distance(vehicle.world_coords, spawn_coords);

        if (distance_to_spawn < 300) {
            for (const role of vehicle.ai.vehicle_crew) {
                if (role.role_occupied) {
                    role.human.ai.switch_task_exit_vehicle();
                }
            }
        } else {
            const vehicle_order = new VehicleOrder();
            vehicle_order.order_drive_to_coords = true;
            vehicle_order.world_coords = math_2d.randomize_coordinates(spawn_coords, 100);
            vehicle_order.exit_vehicle_when_finished = true;
            this.owner.ai.memory.task_vehicle_crew.vehicle_order = vehicle_order;
        }

        return true;
    }

    handle_squad_leader_distance(vehicle: any) {
        if (this.owner.ai.squad.squad_leader === null) {
            return false;
        }

        const distance_to_squad_lead = math_2d.get_distance(this.owner.world_coords, this.owner.ai.squad.squad_leader.world_coords);

        if (distance_to_squad_lead <= this.owner.ai.squad.max_distance_vehicle) {
            return false;
        }

        const vehicle_order = new VehicleOrder();
        vehicle_order.order_drive_to_coords = true;
        vehicle_order.world_coords = copy(this.owner.ai.squad.squad_leader.world_coords);
        if (vehicle.ai.is_transport) {
            vehicle_order.exit_vehicle_when_finished = true;
        }
        this.owner.ai.memory.task_vehicle_crew.vehicle_order = vehicle_order;
        return true;
    }

    handle_default_behavior(vehicle: any) {
        this.owner.ai.memory.task_vehicle_crew.current_action = VehicleCrewAction.WAITING_AT_DESTINATION;
        vehicle.ai.brake_power = 1;
        vehicle.ai.throttle = 0;

        if (!vehicle.ai.is_transport) {
            return;
        }

        let crew_squad_lead = false;
        for (const role of vehicle.ai.vehicle_crew) {
            if (role.role_occupied) {
                if (role.human.ai.squad.squad_leader === role.human) {
                    crew_squad_lead = true;
                    break;
                }
            }
        }

        if (crew_squad_lead) {
            return;
        }

        for (const role of vehicle.ai.vehicle_crew) {
            if (role.role_occupied) {
                role.human.ai.switch_task_exit_vehicle();
            }
        }
    }

}
