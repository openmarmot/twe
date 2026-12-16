/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : vehicle gunner code
 */

import { py_bool, py_eq, py_get, py_in, py_iter, py_len, py_list_pop, py_mapping_get, py_mapping_pop, py_print, py_set, py_str } from "../ts_compat/py_runtime.js";
import { py_mod } from "../ts_compat/python_semantics.js";

import * as random from "../ts_compat/random.js";
import { copy, deepcopy } from "../ts_compat/copy.js";
import { VehicleCrewAction } from "./ai_human_vehicle_crew_action.js";
import * as math_2d from "../engine/math_2d.js";
import * as log from "../engine/log.js";
import * as penetration_calculator from "../engine/penetration_calculator.js";
import { VehicleOrder } from "../engine/vehicle_order.js";
import { TacticalOrder } from "../engine/tactical_order.js";

// import built in modules

// import custom packages

export class AIHumanVehicleGunner {
    owner: any;
    current_burst: any;
    max_burst: any;
    wait_timeout: any;
    reposition_wait_timeout: any;

    constructor(owner: any) {
        this.owner = owner;

        // -- firing pattern stuff
        // burst control keeps ai from shooting continuous streams
        this.current_burst = 0;
        this.max_burst = 5;

        // how long to wait for the driver to rotate before backing off
        this.wait_timeout = 8;
        // longer budget for drive-to-flank / close-distance reposition
        this.reposition_wait_timeout = 20;
    }

    action() {
        // action - called by ai_human_vehicle.update_task_vehicle_crew()
        let role: any;
        let vehicle: any;
        let turret: any;
        let current_action: any;
        let waiting_on_driver: any;
        let target: any;
        let aim: any;

        // ---------------------------------------------------------------------------
        role = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role");
        vehicle = role.vehicle;
        turret = role.turret;

        // figure out what action we are taking
        if (py_bool((((_t: any) => py_bool(_t) ? (py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "fire_missions")) : _t)((((_t: any) => py_bool(_t) ? (py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "engage_indirect_fire")) : _t)((py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target") === null))))))) {
            this.action_engage_indirect_fire();
        }

        current_action = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action");
        waiting_on_driver = py_in([VehicleCrewAction.WAITING_FOR_ROTATE, VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION, VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION, VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE, VehicleCrewAction.WAITING_FOR_BETTER_ANGLE], current_action);

        target = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target");
        if (py_bool((target !== null))) {
            if (py_bool((((_t: any) => py_bool(_t) ? (!(py_bool(waiting_on_driver))) : _t)((py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "calculated_turret_angle") !== null))))) {
                this.action_engage_target();
            } else if (py_bool(py_in([VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE, VehicleCrewAction.WAITING_FOR_BETTER_ANGLE], current_action))) {
                if (py_bool((turret !== null))) {
                    aim = math_2d.get_rotation(turret.world_coords, target.world_coords);
                    this.rotate_turret(turret, aim);
                }
            }
        } else if (py_bool((vehicle.ai.current_speed > 5))) {
            this.action_align_turret_forward();
        }
    }

    action_align_turret_forward() {
        let turret: any;
        let vehicle: any;
        let vehicle_angle: any;
        let current_turret_angle: any;
        let angle_diff: any;

        // ---------------------------------------------------------------------------
        turret = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").turret;
        vehicle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;

        vehicle_angle = math_2d.get_normalized_angle(vehicle.rotation_angle);
        current_turret_angle = math_2d.get_normalized_angle(turret.rotation_angle);
        angle_diff = Math.abs((py_mod(((vehicle_angle - current_turret_angle) + 180), 360) - 180));

        if (py_bool((angle_diff > 5))) {
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "calculated_turret_angle", vehicle.rotation_angle);
            this.rotate_turret(turret, vehicle.rotation_angle);
        }
    }

    action_engage_indirect_fire() {
        let turret: any;
        let fire_mission: any;

        // ---------------------------------------------------------------------------
        turret = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").turret;
        fire_mission = py_get(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "fire_missions"), 0);

        // rotate turret towards target. true if rotation matches
        if (py_bool(this.rotate_turret(turret, py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "calculated_turret_angle")))) {
            if (py_bool(turret.ai.handle_fire())) {
                fire_mission.rounds_fired += 1;
            }
        }
    }

    action_engage_target() {
        let target: any;
        let turret: any;

        // thats pretty much it. think can stop the engagement when we've fired enough as indirect fire weapons are fairly slow firing

        // ---------------------------------------------------------------------------
        target = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target");
        // the computed lead on the target
        turret = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").turret;

        // rotate turret towards target. true if rotation matches
        if (py_bool(this.rotate_turret(turret, py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "calculated_turret_angle")))) {
            if (py_bool(target.is_human)) {
                if (py_bool((target.ai.blood_pressure < 1))) {
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", null);
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.SCANNING);
                    return;
                }
            }
            if (py_bool(target.is_vehicle)) {
                if (py_bool((((_t: any) => py_bool(_t) ? _t : (target.ai.vehicle_disabled))((target.ai.check_if_vehicle_is_occupied() === false))))) {
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", null);
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.SCANNING);
                    return;
                }
            }

            // handle bursts and fire weapon
            if (py_bool(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "engage_primary_weapon"))) {
                if (py_bool(turret.ai.handle_fire())) {
                    this.current_burst += 1;
                }
            }

            if (py_bool(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "engage_coaxial_weapon"))) {
                if (py_bool(turret.ai.handle_fire_coax())) {
                    this.current_burst += 1;
                }
            }

            if (py_bool((this.current_burst > this.max_burst))) {
                this.current_burst = random.randint(0, (this.max_burst - 3));

                // prevents the next burst from being sent at the same target while bullets are in flight
                // less of an issue with vehicle targets
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", null);
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.SCANNING);
            }
        }
    }

    calculate_turret_aim(turret: any, target: any, weapon: any) {
        // calculates the correct turret angle to hit a target - now with angular dispersion
        let base_coords: any;
        let distance: any;
        let time_passed: any;
        let aim_coords: any;
        let vehicle: any;
        let destination: any;
        let ideal_angle: any;
        let angular_dispersion: any;
        let distance_dispersion: any;
        let optic: any;
        let multiplier: any;
        let angular_error: any;
        let final_angle: any;

        // ---------------------------------------------------------------------------
        base_coords = target.world_coords;
        distance = math_2d.get_distance(turret.world_coords, base_coords);

        // --- Lead calculation (move aim point forward based on target motion) ---
        weapon.ai.calculated_range = (distance + random.randint(0, 500));
        time_passed = (distance / weapon.ai.muzzle_velocity);

        aim_coords = base_coords;

        if (py_bool((((_t: any) => py_bool(_t) ? ((target.ai.current_speed > 0)) : _t)(target.is_vehicle)))) {
            aim_coords = math_2d.moveAlongVector(target.ai.current_speed, aim_coords, target.heading, time_passed);
        }

        if (py_bool(target.is_human)) {
            if (py_bool(target.ai.in_vehicle())) {
                vehicle = py_get(py_get(target.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
                if (py_bool((vehicle.ai.current_speed > 0))) {
                    aim_coords = math_2d.moveAlongVector(vehicle.ai.current_speed, aim_coords, vehicle.heading, time_passed);
                }
            } else if (py_bool(py_eq(py_get(target.ai.memory, "current_task"), "task_move_to_location"))) {
                destination = py_get(py_get(target.ai.memory, "task_move_to_location"), "destination");
                aim_coords = math_2d.moveTowardsTarget(target.ai.get_calculated_speed(), aim_coords, destination, time_passed);
            }
        }

        // --- Ideal angle to the led aim point ---
        ideal_angle = math_2d.get_rotation(turret.world_coords, aim_coords);

        // --- Calculate total angular dispersion (in degrees) ---
        angular_dispersion = weapon.ai.mechanical_accuracy_deg;

        // Crew stress (shaking hands, etc.)
        if (py_bool((this.owner.ai.blood_pressure < 100))) {
            angular_dispersion += 0.3;
        }
        if (py_bool((this.owner.ai.blood_pressure < 50))) {
            angular_dispersion += 1.5;
        }

        // Distance-based aiming difficulty (harder to range/identify precisely)
        distance_dispersion = 0.0;
        if (py_bool((distance > 1000))) {
            distance_dispersion += 0.2;
        }
        if (py_bool((distance > 2000))) {
            distance_dispersion += 0.2;
        }
        if (py_bool((distance > 3000))) {
            distance_dispersion += 0.5;
        }
        if (py_bool((distance > 3500))) {
            distance_dispersion += 0.5;
        }

        // --- Optic influence (only affects the distance/aiming component) ---
        optic = turret.ai.gun_sight;
        if (py_bool(optic)) {
            multiplier = optic.ai.get_dispersion_multiplier(distance);
            distance_dispersion *= multiplier;
        }
        // Optional close-range penalty already baked into multiplier

        angular_dispersion += distance_dispersion;

        // Minimum dispersion to prevent perfect shots
        angular_dispersion = Math.max(0.05, angular_dispersion);

        // --- Apply random angular error ---
        angular_error = random.uniform((-(angular_dispersion)), angular_dispersion);
        final_angle = (ideal_angle + angular_error);

        // --- Store result ---
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "calculated_turret_angle", final_angle);
    }

    calculate_turret_aim_indirect(turret: any, target_position: any, weapon: any) {
        // calculates the correct turret angle to hit a target
        let aim_coords: any;
        let distance: any;
        let adjust_max: any;

        // ---------------------------------------------------------------------------
        aim_coords = target_position;
        // guess how long it will take for the bullet to arrive
        distance = math_2d.get_distance(turret.world_coords, target_position);

        // - determine adjustment -
        adjust_max = 0;
        adjust_max += weapon.ai.mechanical_accuracy;

        if (py_bool((this.owner.ai.blood_pressure < 100))) {
            adjust_max += 10;
        }
        if (py_bool((this.owner.ai.blood_pressure < 50))) {
            adjust_max += 50;
        }

        if (py_bool((distance > 1000))) {
            adjust_max += 10;
        }
        if (py_bool((distance > 2000))) {
            adjust_max += 20;
        }
        if (py_bool((distance > 3000))) {
            adjust_max += 30;
        }
        if (py_bool((distance > 3500))) {
            adjust_max += 40;
        }

        if (py_bool((adjust_max < 0))) {
            adjust_max = 0;
        }

        // final results
        aim_coords = [(py_get(aim_coords, 0) + random.uniform((-(adjust_max)), adjust_max)), (py_get(aim_coords, 1) + random.uniform((-(adjust_max)), adjust_max))];

        // we want the projectile to collide so aim point will be a bit past it
        weapon.ai.calculated_range = (distance + random.randint((-(adjust_max)), adjust_max));

        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "calculated_turret_angle", math_2d.get_rotation(turret.world_coords, aim_coords));
    }

    check_vehicle_turret_rotation_real_angle(rotation_angle: any, turret: any) {
        // checks whether a vehicle turret can rotate to match a world angle
        let vehicle_angle: any;
        let target_angle: any;
        let required_delta: any;

        // ---------------------------------------------------------------------------
        vehicle_angle = math_2d.get_normalized_angle(turret.ai.vehicle.rotation_angle);
        target_angle = math_2d.get_normalized_angle(rotation_angle);
        required_delta = (py_mod(((target_angle - vehicle_angle) + 180), 360) - 180);
        return ((py_get(turret.ai.rotation_range, 0) <= required_delta) && (required_delta <= py_get(turret.ai.rotation_range, 1)));
    }

    crew_has_driver(vehicle: any) {
        // True if an occupied driver role exists (do not assume crew[0]).
        let role: any;

        // ---------------------------------------------------------------------------
        for (role of py_iter(vehicle.ai.vehicle_crew)) {
            if (py_bool((((_t: any) => py_bool(_t) ? (role.role_occupied) : _t)(role.is_driver)))) {
                return true;
            }
        }
        return false;
    }

    rotate_turret(turret: any, desired_angle: any) {
        // rotates a turret. returns True/False as to whether the turret is at the desired angle
        let current_angle: any;
        let diff: any;

        // ---------------------------------------------------------------------------
        current_angle = math_2d.get_normalized_angle(turret.rotation_angle);
        desired_angle = math_2d.get_normalized_angle(desired_angle);

        // Compute shortest signed difference (-180 to +180)
        diff = (py_mod(((desired_angle - current_angle) + 180), 360) - 180);

        // If close enough, snap to exact angle and stop
        if (py_bool((Math.abs(diff) <= 2))) {
            turret.rotation_angle = desired_angle;
            turret.ai.rotation_change = 0;
            return true;
        }

        // Rotate in the direction of the shortest diff
        // Assumption: positive rotation_change increases angle (e.g., clockwise); adjust signs if your coord system is counterclockwise
        if (py_bool((diff > 0))) {
            turret.ai.handle_rotate_left();
        } else {
            turret.ai.handle_rotate_right();
        }

        return false;
    }

    think() {
        // think - called by ai_human_vehicle.update_task_vehicle_crew
        let vehicle: any;
        let turret: any;
        let b: any;
        let current_action: any;
        let rotate_waits: any;
        let reposition_waits: any;
        let wait_start: any;
        let elapsed: any;
        let out_of_ammo_primary: any;
        let out_of_ammo_coax: any;
        let turret_jammed: any;
        let weapons_damaged: any;
        let weapons_jammed: any;
        let ammo_gun: any;
        let ammo_inventory: any;
        let magazine_count: any;
        let judge: any;
        let target: any;

        // ---------------------------------------------------------------------------
        vehicle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
        turret = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").turret;

        if (py_bool((turret === null))) {
            py_print(`turret none in ${py_str(vehicle.name)}, role ${py_str(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").role_name)}`);
            for (b of py_iter(vehicle.ai.vehicle_crew)) {
                py_print(` role: ${py_str(b.role_name)} is_driver: ${py_str(b.is_driver)} is_gunner: ${py_str(b.is_gunner)} is_commander ${py_str(b.is_commander)}`);
            }
        }

        // reset engagement commands
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "engage_primary_weapon", false);
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "engage_coaxial_weapon", false);
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "engage_indirect_fire", false);

        // watchdog: don't sit in a driver wait forever (stuck rotate, no-op
        // flank, or driver never picking up the request). back off and re-evaluate.
        current_action = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action");
        rotate_waits = [VehicleCrewAction.WAITING_FOR_ROTATE, VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION];
        reposition_waits = [VehicleCrewAction.WAITING_FOR_BETTER_ANGLE, VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE, VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION];
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (py_in(reposition_waits, current_action)))(py_in(rotate_waits, current_action))))) {
            wait_start = py_mapping_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "wait_start_time", 0);
            if (py_bool(py_eq(wait_start, 0))) {
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "wait_start_time", this.owner.world.world_seconds);
            } else {
                elapsed = (this.owner.world.world_seconds - wait_start);
                if (py_bool((((_t: any) => py_bool(_t) ? ((elapsed > this.wait_timeout)) : _t)(py_in(rotate_waits, current_action))))) {
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "rotate_cooldown_until", (this.owner.world.world_seconds + 4));
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", null);
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.SCANNING);
                    py_mapping_pop(py_get(this.owner.ai.memory, "task_vehicle_crew"), "wait_start_time", null, true);
                    return;
                }
                if (py_bool((((_t: any) => py_bool(_t) ? ((elapsed > this.reposition_wait_timeout)) : _t)(py_in(reposition_waits, current_action))))) {
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.NONE);
                    py_mapping_pop(py_get(this.owner.ai.memory, "task_vehicle_crew"), "wait_start_time", null, true);
                }
            }
        } else {
            py_mapping_pop(py_get(this.owner.ai.memory, "task_vehicle_crew"), "wait_start_time", null, true);
        }

        // handle the reloading action
        if (py_bool(py_eq(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action"), VehicleCrewAction.RELOADING_PRIMARY))) {
            if (py_bool((this.reload_is_still_useful(turret.ai.primary_weapon, vehicle) === false))) {
                this.cancel_reload();
                return;
            }
            if (py_bool(((this.owner.world.world_seconds - py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_start_time")) > turret.ai.primary_weapon_reload_speed))) {
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.NONE);
                this.think_reload(turret.ai.primary_weapon);
                // the belts just changed. decide the next action on the next think,
                // so this same pass cannot start another reload immediately.
                return;
            } else {
                return;
            }
        }
        if (py_bool(py_eq(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action"), VehicleCrewAction.RELOADING_COAX))) {
            if (py_bool((this.reload_is_still_useful(turret.ai.coaxial_weapon, vehicle) === false))) {
                this.cancel_reload();
                return;
            }
            if (py_bool(((this.owner.world.world_seconds - py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_start_time")) > turret.ai.coaxial_weapon_reload_speed))) {
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.NONE);
                this.think_reload(turret.ai.coaxial_weapon);
                return;
            } else {

                return;
            }
        }

        out_of_ammo_primary = false;
        out_of_ammo_coax = false;
        turret_jammed = turret.ai.turret_jammed;
        weapons_damaged = false;
        weapons_jammed = false;

        // check main gun ammo
        const _unpack = this.owner.ai.check_ammo(turret.ai.primary_weapon, vehicle);
        ammo_gun = _unpack[0];
        ammo_inventory = _unpack[1];
        magazine_count = _unpack[2];
        if (py_bool(py_eq(ammo_gun, 0))) {
            if (py_bool((ammo_inventory > 0))) {
                judge = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target");
                if (py_bool((((_t: any) => py_bool(_t) ? (judge.is_vehicle) : _t)((judge !== null))))) {
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_judge", judge);
                }
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_start_time", this.owner.world.world_seconds);
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.RELOADING_PRIMARY);
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", null);
                return;
            } else {
                out_of_ammo_primary = true;
            }
        }

        // check coax ammo
        if (py_bool((turret.ai.coaxial_weapon !== null))) {
            const _unpack = this.owner.ai.check_ammo(turret.ai.coaxial_weapon, vehicle);
            ammo_gun = _unpack[0];
            ammo_inventory = _unpack[1];
            magazine_count = _unpack[2];
            if (py_bool(py_eq(ammo_gun, 0))) {
                if (py_bool((ammo_inventory > 0))) {
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_start_time", this.owner.world.world_seconds);
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.RELOADING_COAX);
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", null);
                    return;
                } else {
                    out_of_ammo_coax = true;
                }
            }
        } else {
            out_of_ammo_coax = true;
        }

        // check weapons
        if (py_bool(turret.ai.primary_weapon)) {
            if (py_bool(turret.ai.primary_weapon.ai.damaged)) {
                weapons_damaged = true;
            }
            if (py_bool(turret.ai.primary_weapon.ai.action_jammed)) {
                weapons_jammed = true;
            }
        }
        if (py_bool(turret.ai.coaxial_weapon)) {
            if (py_bool(turret.ai.coaxial_weapon.ai.damaged)) {
                out_of_ammo_coax = true;
            }
            if (py_bool(turret.ai.coaxial_weapon.ai.action_jammed)) {
                weapons_jammed = true;
            }
        }

        // special case
        if (py_bool((((_t: any) => py_bool(_t) ? (turret.ai.primary_turret) : _t)(out_of_ammo_primary)))) {
            vehicle.ai.vehicle_out_of_ammo = true;
        }

        if (py_bool((((_t: any) => py_bool(_t) ? (out_of_ammo_primary) : _t)(out_of_ammo_coax)))) {
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.OUT_OF_AMMO);
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", null);
            return;
        }

        if (py_bool(turret_jammed)) {
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.TURRET_JAMMED);
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", null);
            return;
        }

        // need to figure out what we do if anything for a damaged coax
        if (py_bool(weapons_damaged)) {
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WEAPONS_DAMAGED);
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", null);
            return;
        }

        if (py_bool(weapons_jammed)) {
            if (py_bool(py_eq(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action"), VehicleCrewAction.CLEARING_JAM))) {
                if (py_bool(turret.ai.primary_weapon)) {
                    if (py_bool(turret.ai.primary_weapon.ai.action_jammed)) {
                        this.owner.ai.speak("fixing jammed gun");
                        turret.ai.primary_weapon.ai.action_jammed = false;
                    }
                }
                if (py_bool(turret.ai.coaxial_weapon)) {
                    if (py_bool(turret.ai.coaxial_weapon.ai.action_jammed)) {
                        this.owner.ai.speak("fixing jammed gun");
                        turret.ai.coaxial_weapon.ai.action_jammed = false;
                    }
                }
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.SCANNING);
            } else {
                // this should then flow through to getting a new target
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.CLEARING_JAM);
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", null);
                // wait for a bit to simulate fixing.
                // on the next loop it will be fixed
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(25, 45));
                return;
            }
        }

        if (py_bool((py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target") === null))) {
            target = null;
            if (py_bool(turret.ai.primary_weapon.ai.direct_fire)) {
                if (py_bool(turret.ai.primary_weapon.ai.use_antitank)) {
                    target = this.owner.ai.get_target(false, true);
                } else {
                    target = this.owner.ai.get_target(true, false);
                }
                if (py_bool((target !== null))) {
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", target);
                }
            } else if (py_bool(turret.ai.coaxial_weapon)) {
                if (py_bool(turret.ai.coaxial_weapon.ai.direct_fire)) {
                    target = this.owner.ai.get_target(true, false);
                }
            }
        }

        // we have a target, lets think about it in more detail
        if (py_bool((py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target") !== null))) {
            this.think_examine_target(out_of_ammo_primary, out_of_ammo_coax);
        } else if (py_bool((((_t: any) => py_bool(_t) ? (py_eq(out_of_ammo_primary, false)) : _t)(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "fire_missions"))))) {
            this.think_fire_mission();
        } else {
            this.think_idle();
        }
    }

    reload_is_still_useful(weapon: any, vehicle: any) {
        // False when a loaded gun is being changed for a fight that is over.
        //
        //         An empty gun keeps reloading. A fire mission keeps reloading.
        //         Spotted infantry or vehicles keep a type-change going.
        //         
        let ammo_gun: any;
        let _ammo_inventory: any;
        let _magazine_count: any;
        let crew: any;

        // ---------------------------------------------------------------------------
        const _unpack = this.owner.ai.check_ammo(weapon, vehicle);
        ammo_gun = _unpack[0];
        _ammo_inventory = _unpack[1];
        _magazine_count = _unpack[2];
        if (py_bool(py_eq(ammo_gun, 0))) {
            return true;
        }
        crew = py_get(this.owner.ai.memory, "task_vehicle_crew");
        if (py_bool(py_mapping_get(crew, "fire_missions"))) {
            return true;
        }
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (this.owner.ai.vehicle_targets))(this.owner.ai.human_targets)))) {
            return true;
        }
        return false;
    }

    cancel_reload() {
        // drop a reload and the target that caused it
        let crew: any;

        // ---------------------------------------------------------------------------
        crew = py_get(this.owner.ai.memory, "task_vehicle_crew");
        py_set(crew, "current_action", VehicleCrewAction.SCANNING);
        py_set(crew, "target", null);
        py_mapping_pop(crew, "reload_judge", null, true);
    }

    think_examine_target(out_of_ammo_primary: any, out_of_ammo_coax: any) {
        // thinking about the current target after other things have been thought about
        let vehicle: any;
        let turret: any;
        let target: any;
        let rotation_angle: any;
        let rotation_check: any;
        let engage_primary: any;
        let engage_primary_reason: any;
        let engage_coaxial: any;
        let engage_coaxial_reason: any;
        let m: any;
        let cooldown: any;
        let v_armor: any;
        let v_pax: any;
        let mag: any;
        let has_he: any;
        let container: any;
        let target_name: any;

        // ---------------------------------------------------------------------------
        vehicle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
        turret = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").turret;
        target = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target");

        // check whether target is still a threat
        if (py_bool(target.is_human)) {
            if (py_bool((target.ai.blood_pressure < 1))) {
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", null);
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.SCANNING);
                return;
            }
        } else if (py_bool(target.is_vehicle)) {
            if (py_bool((((_t: any) => py_bool(_t) ? _t : (target.ai.vehicle_disabled))((target.ai.check_if_vehicle_is_occupied() === false))))) {
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", null);
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.SCANNING);
                return;
            }
        }

        // a loaded full-caliber AP round stays put when it can penetrate.
        // subcaliber is loaded only when that round cannot, and is put back
        // once a full-caliber round can.
        if (py_bool((((_t: any) => py_bool(_t) ? ((out_of_ammo_primary === false)) : _t)(target.is_vehicle)))) {
            if (py_bool(this.swap_at_round(turret.ai.primary_weapon, vehicle, target))) {
                return;
            }
        }

        // check rotation
        rotation_angle = math_2d.get_rotation(turret.world_coords, target.world_coords);
        rotation_check = this.check_vehicle_turret_rotation_real_angle(rotation_angle, turret);

        // check engagement for each weapon
        engage_primary = false;
        engage_primary_reason = "";
        engage_coaxial = false;
        engage_coaxial_reason = "";
        if (py_bool((out_of_ammo_primary === false))) {
            const _unpack = this.owner.ai.calculate_engagement(turret.ai.primary_weapon, target);
            engage_primary = _unpack[0];
            engage_primary_reason = _unpack[1];

            // this is necessary to force a reload if we are
            // trying to engage a vehicle with HE and have compatible AT in the inventory
            // otherwise the gunner will just drop all vehicle targets because he can't pen
            if (py_bool((((_t: any) => py_bool(_t) ? (target.is_vehicle) : _t)((engage_primary === false))))) {
                if (py_bool(py_eq(engage_primary_reason, ""))) {
                    if (py_bool(turret.ai.primary_weapon.ai.magazine)) {
                        if (py_bool((turret.ai.primary_weapon.ai.magazine.ai.use_antitank === false))) {
                            for (m of py_iter(vehicle.ai.ammo_rack)) {
                                if (py_bool(py_in(m.ai.compatible_guns, turret.ai.primary_weapon.world_builder_identity))) {
                                    if (py_bool((py_len(m.ai.projectiles) > 0))) {
                                        if (py_bool(m.ai.use_antitank)) {
                                            if (py_bool(py_eq(random.randint(0, 1), 0))) {
                                                engage_primary = true;
                                                break;
                                            }
                                            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_start_time", this.owner.world.world_seconds);
                                            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.RELOADING_PRIMARY);
                                            return;
                                        }
                                    }
                                }
                            }
                        }
                    }
                } else if (py_bool(py_eq(engage_primary_reason, "need to get closer to penetrate"))) {
                    if (py_bool(turret.ai.primary_turret)) {
                        if (py_bool(this.crew_has_driver(vehicle))) {
                            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(0.5, 1));
                            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE);
                            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action_details", `Waiting for driver to close distance with ${py_str(target.name)}`);
                            return;
                        }
                    }
                } else if (py_bool(py_eq(engage_primary_reason, "need better angle"))) {
                    if (py_bool(vehicle.ai.is_towed_gun)) {
                        cooldown = py_mapping_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "rotate_cooldown_until", 0);
                        if (py_bool((((_t: any) => py_bool(_t) ? ((this.owner.world.world_seconds >= cooldown)) : _t)((((_t: any) => py_bool(_t) ? (this.crew_has_driver(vehicle)) : _t)((((_t: any) => py_bool(_t) ? (turret.ai.primary_turret) : _t)((rotation_check === false))))))))) {
                            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(1.5, 2));
                            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WAITING_FOR_ROTATE);
                            return;
                        }
                        if (py_bool(turret.ai.primary_weapon)) {
                            this.calculate_turret_aim(turret, target, turret.ai.primary_weapon);
                        }
                        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(0.5, 1));
                        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.SCANNING);
                        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action_details", `Holding fire on ${py_str(target.name)}; the gun stays put`);
                        return;
                    }
                    if (py_bool(turret.ai.primary_turret)) {
                        if (py_bool(this.crew_has_driver(vehicle))) {
                            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(0.5, 1));
                            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WAITING_FOR_BETTER_ANGLE);
                            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action_details", `Waiting for driver to get a better angle on ${py_str(target.name)}`);
                            return;
                        }
                    }
                }
            }

            // if we can't pen occasionally send a round out anyways.
            if (py_bool((((_t: any) => py_bool(_t) ? (py_eq(engage_primary_reason, "")) : _t)((engage_primary === false))))) {
                if (py_bool(py_eq(random.randint(0, 4), 0))) {
                    engage_primary = true;
                }
            }

            // Force reload if we have a pure AT round loaded on a soft/0-armor vehicle
            // (the missing half of the HE->AT logic above). HE is far more effective
            // on unarmored targets; this also helps when capacity>1 mags are in use.
            if (py_bool(target.is_vehicle)) {
                v_armor = py_get(py_mapping_get(target.ai.vehicle_armor, "front", [0]), 0);
                v_pax = py_get(py_mapping_get(target.ai.passenger_compartment_armor, "front", [0]), 0);
                if (py_bool((((_t: any) => py_bool(_t) ? ((v_pax <= 2)) : _t)((v_armor <= 4))))) {
                    if (py_bool(turret.ai.primary_weapon.ai.magazine)) {
                        mag = turret.ai.primary_weapon.ai.magazine;
                        if (py_bool(mag.ai.use_antitank)) {
                            has_he = false;
                            for (container of py_iter([vehicle.ai.ammo_rack, vehicle.ai.inventory])) {
                                for (m of py_iter(container)) {
                                    if (py_bool(m.is_gun_magazine)) {
                                        if (py_bool(py_in(m.ai.compatible_guns, turret.ai.primary_weapon.world_builder_identity))) {
                                            if (py_bool((py_len(m.ai.projectiles) > 0))) {
                                                if (py_bool((((_t: any) => py_bool(_t) ? ((m.ai.use_antitank === false)) : _t)(m.ai.use_antipersonnel)))) {
                                                    has_he = true;
                                                    break;
                                                }
                                            }
                                        }
                                    }
                                }
                                if (py_bool(has_he)) {
                                    break;
                                }
                            }
                            if (py_bool(has_he)) {
                                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_start_time", this.owner.world.world_seconds);
                                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.RELOADING_PRIMARY);
                                return;
                            }
                        }
                    }
                }
            }
        }

        // out_of_ammo_coax will be true if there is no coax, or the coax is damaged
        if (py_bool((out_of_ammo_coax === false))) {
            const _unpack = this.owner.ai.calculate_engagement(turret.ai.coaxial_weapon, target);
            engage_coaxial = _unpack[0];
            engage_coaxial_reason = _unpack[1];
        }

        if (py_bool(rotation_check)) {
            if (py_bool(engage_primary)) {
                if (py_bool(engage_coaxial)) {
                    if (py_bool(target.is_human)) {
                        engage_primary = false;
                    }
                } else if (py_bool(target.is_human)) {
                    if (py_bool(turret.ai.primary_weapon.ai.magazine)) {
                        if (py_bool(py_eq(turret.ai.primary_weapon.ai.magazine.ai.use_antipersonnel, false))) {
                            engage_primary = false;
                        }
                    }
                }
            }

            // save the engagement commands for the gunner actions
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "engage_primary_weapon", engage_primary);
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "engage_coaxial_weapon", engage_coaxial);
            turret.ai.primary_weapon.ai.indirect_fire_mode = false;

            if (py_bool(engage_primary)) {
                this.calculate_turret_aim(turret, target, turret.ai.primary_weapon);
                target_name = target.name;
                if (py_bool(target.is_human)) {
                    target_name = "soldiers";
                }
                this.owner.ai.add_journal_entry(`Firing ${py_str(turret.ai.primary_weapon.name)} at ${py_str(target_name)}`);
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.ENGAGING);
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action_details", `Engaging ${py_str(target_name)}`);
                return;
            }
            if (py_bool(engage_coaxial)) {
                this.calculate_turret_aim(turret, target, turret.ai.coaxial_weapon);
                target_name = target.name;
                if (py_bool(target.is_human)) {
                    target_name = "soldiers";
                }
                this.owner.ai.add_journal_entry(`Firing coax at ${py_str(target_name)}`);
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.ENGAGING);
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action_details", `Engaging ${py_str(target_name)}`);
                return;
            }
        }

        // - results: rotation issue
        if (py_bool((rotation_check === false))) {
            if (py_bool(turret.ai.primary_turret)) {
                if (py_bool((((_t: any) => py_bool(_t) ? _t : (engage_coaxial))(engage_primary)))) {
                    cooldown = py_mapping_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "rotate_cooldown_until", 0);
                    if (py_bool((((_t: any) => py_bool(_t) ? ((this.owner.world.world_seconds >= cooldown)) : _t)(this.crew_has_driver(vehicle))))) {
                        if (py_bool((((_t: any) => py_bool(_t) ? _t : (py_eq(random.randint(0, 1), 1)))(target.is_vehicle)))) {
                            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(1.5, 2));
                            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WAITING_FOR_ROTATE);
                            return;
                        }
                    }
                }
            }
        }

        // default
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", null);
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.SCANNING);
    }

    think_fire_mission() {
        // indirect fire mission
        let turret: any;
        let fire_mission: any;
        let distance: any;
        let rotation_angle: any;
        let rotation_check: any;
        let mag: any;

        // ---------------------------------------------------------------------------
        turret = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").turret;
        fire_mission = py_get(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "fire_missions"), 0);

        // getting this far means we have ammo for the primary weapon and a fire mission

        // check if the fire mission is complete
        if (py_bool((fire_mission.rounds_fired >= fire_mission.rounds_requested))) {
            py_list_pop(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "fire_missions"), 0);
            return;
        }

        // range ?
        distance = math_2d.get_distance(this.owner.world_coords, fire_mission.world_coords);
        if (py_bool((distance > turret.ai.primary_weapon.ai.indirect_range))) {
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(1.5, 2));
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION);
            return;
        }

        // turret rotation ?
        // check rotation
        rotation_angle = math_2d.get_rotation(turret.world_coords, fire_mission.world_coords);
        rotation_check = this.check_vehicle_turret_rotation_real_angle(rotation_angle, turret);

        if (py_bool(py_eq(rotation_check, false))) {
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(1.5, 2));
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION);
            return;
        }

        // ensure we have HE loaded for indirect fire
        if (py_bool(turret.ai.primary_weapon.ai.magazine)) {
            mag = turret.ai.primary_weapon.ai.magazine;
            if (py_bool((((_t: any) => py_bool(_t) ? (!(py_bool(mag.ai.use_antipersonnel))) : _t)(mag.ai.use_antitank)))) {
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_start_time", this.owner.world.world_seconds);
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.RELOADING_PRIMARY);
                return;
            }
        }

        this.calculate_turret_aim_indirect(turret, fire_mission.world_coords, turret.ai.primary_weapon);
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "engage_indirect_fire", true);
        turret.ai.primary_weapon.ai.indirect_fire_mode = true;
        // gotta think of a better word, but 'Engaging' triggers the driver to wait
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.ENGAGING);
    }

    think_idle() {
        // think about what to do when we have no other tasks

        // ---------------------------------------------------------------------------
        if (py_bool(py_in([VehicleCrewAction.WAITING_FOR_ROTATE, VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION, VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION, VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE, VehicleCrewAction.WAITING_FOR_BETTER_ANGLE], py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action")))) {
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.SCANNING);
        }
    }

    magazine_projectile_type(magazine: any) {
        // projectile name loaded in a magazine, or None

        // ---------------------------------------------------------------------------
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (py_eq(py_len(magazine.ai.projectiles), 0)))((magazine === null))))) {
            return null;
        }
        return py_get(magazine.ai.projectiles, 0).ai.projectile_type;
    }

    is_subcaliber(projectile_type: any) {
        // tungsten core. full-caliber AP is preferred when it can penetrate
        let data: any;

        // ---------------------------------------------------------------------------
        if (py_bool((projectile_type === null))) {
            return false;
        }
        data = py_mapping_get(penetration_calculator.projectile_data, projectile_type);
        if (py_bool((data === null))) {
            return false;
        }
        return py_eq(py_get(data, "projectile_material"), "tungsten");
    }

    magazine_can_pen_vehicle(magazine: any, target: any) {
        // True if this round can penetrate the faced hull or casemate
        let projectile: any;
        let distance: any;
        let rotation_angle: any;
        let hit_side: any;
        let relative_angle: any;
        let armor_dict: any;
        let penetrated: any;
        let _: any;

        // ---------------------------------------------------------------------------
        projectile = py_get(magazine.ai.projectiles, 0);
        distance = math_2d.get_distance(this.owner.world_coords, target.world_coords);
        rotation_angle = math_2d.get_rotation(this.owner.world_coords, target.world_coords);
        const _unpack = math_2d.calculate_hit_side(target.rotation_angle, rotation_angle);
        hit_side = _unpack[0];
        relative_angle = _unpack[1];
        for (armor_dict of py_iter([target.ai.passenger_compartment_armor, target.ai.vehicle_armor])) {
            const _unpack = penetration_calculator.calculate_penetration(projectile, distance, "steel", py_get(armor_dict, hit_side), hit_side, relative_angle);
            penetrated = _unpack[0];
            if (py_bool(penetrated)) {
                return true;
            }
        }
        return false;
    }

    choose_at_magazine(magazines: any, target: any, heat_magazines: any = null) {
        // full-caliber AP, then HEAT, then subcaliber, whichever can penetrate
        let standard: any;
        let subcaliber: any;
        let magazine: any;
        let projectile_type: any;

        // ---------------------------------------------------------------------------
        if (py_bool((heat_magazines === null))) {
            heat_magazines = [];
        }
        standard = [];
        subcaliber = [];
        for (magazine of py_iter(magazines)) {
            projectile_type = this.magazine_projectile_type(magazine);
            if (py_bool(this.is_subcaliber(projectile_type))) {
                subcaliber.push(magazine);
            } else {
                standard.push(magazine);
            }
        }

        if (py_bool((((_t: any) => py_bool(_t) ? (target.is_vehicle) : _t)((target !== null))))) {
            for (magazine of py_iter(standard)) {
                if (py_bool(this.magazine_can_pen_vehicle(magazine, target))) {
                    return magazine;
                }
            }
            for (magazine of py_iter(heat_magazines)) {
                if (py_bool(this.magazine_can_pen_vehicle(magazine, target))) {
                    return magazine;
                }
            }
            for (magazine of py_iter(subcaliber)) {
                if (py_bool(this.magazine_can_pen_vehicle(magazine, target))) {
                    return magazine;
                }
            }
        }

        // nothing penetrates: keep a full-caliber round rather than spending HEAT or tungsten
        if (py_bool((py_len(standard) > 0))) {
            return py_get(standard, 0);
        }
        if (py_bool((py_len(subcaliber) > 0))) {
            return py_get(subcaliber, 0);
        }
        if (py_bool((py_len(heat_magazines) > 0))) {
            return py_get(heat_magazines, 0);
        }
        return null;
    }

    swap_at_round(weapon: any, vehicle: any, target: any) {
        // start a reload when the loaded AT round is the wrong type. returns bool
        let loaded: any;
        let v_armor: any;
        let v_pax: any;
        let at_magazines: any;
        let heat_magazines: any;
        let container: any;
        let magazine: any;
        let chosen: any;
        let loaded_type: any;
        let chosen_type: any;
        let loaded_pens: any;
        let chosen_pens: any;

        // ---------------------------------------------------------------------------
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((weapon.ai.magazine === null)))((weapon === null))))) {
            return false;
        }
        loaded = weapon.ai.magazine;
        // plain HE stays on its own reload path. HEAT is use_antitank and use_antipersonnel.
        if (py_bool((loaded.ai.use_antitank === false))) {
            return false;
        }
        // soft vehicles are reloaded to HE by the caller
        v_armor = py_get(py_mapping_get(target.ai.vehicle_armor, "front", [0]), 0);
        v_pax = py_get(py_mapping_get(target.ai.passenger_compartment_armor, "front", [0]), 0);
        if (py_bool((((_t: any) => py_bool(_t) ? ((v_pax <= 2)) : _t)((v_armor <= 4))))) {
            return false;
        }

        at_magazines = [];
        heat_magazines = [];
        for (container of py_iter([vehicle.ai.ammo_rack, vehicle.ai.inventory])) {
            for (magazine of py_iter(container)) {
                if (py_bool((magazine.is_gun_magazine === false))) {
                    continue;
                }
                if (py_bool(!(py_in(magazine.ai.compatible_guns, weapon.world_builder_identity)))) {
                    continue;
                }
                if (py_bool(py_eq(py_len(magazine.ai.projectiles), 0))) {
                    continue;
                }
                if (py_bool((magazine.ai.use_antitank === false))) {
                    continue;
                }
                if (py_bool(magazine.ai.use_antipersonnel)) {
                    heat_magazines.push(magazine);
                } else {
                    at_magazines.push(magazine);
                }
            }
        }
        chosen = this.choose_at_magazine(at_magazines, target, heat_magazines);
        if (py_bool((chosen === null))) {
            return false;
        }
        loaded_type = this.magazine_projectile_type(loaded);
        chosen_type = this.magazine_projectile_type(chosen);
        if (py_bool(py_eq(loaded_type, chosen_type))) {
            return false;
        }

        loaded_pens = this.magazine_can_pen_vehicle(loaded, target);
        chosen_pens = this.magazine_can_pen_vehicle(chosen, target);
        // the belt in the gun already penetrates. leave it there.
        if (py_bool(loaded_pens)) {
            return false;
        }
        // neither belt penetrates. keep a full-caliber AP round.
        // tungsten and HEAT are still put away for that full-caliber belt.
        if (py_bool((chosen_pens === false))) {
            if (py_bool((((_t: any) => py_bool(_t) ? ((loaded.ai.use_antipersonnel === false)) : _t)((this.is_subcaliber(loaded_type) === false))))) {
                return false;
            }
        }

        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_start_time", this.owner.world.world_seconds);
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.RELOADING_PRIMARY);
        return true;
    }

    think_reload(weapon: any) {
        // think about how we want to reload
        let vehicle: any;
        let turret: any;
        let target: any;
        let for_at: any;
        let for_ap: any;
        let for_both: any;
        let m: any;
        let new_magazine: any;
        let prefer_at: any;
        let prefer_ap: any;
        let v: any;
        let v_armor: any;
        let v_pax: any;
        let stashed_judge: any;
        let judge: any;
        let reload_success: any;

        // ---------------------------------------------------------------------------
        vehicle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
        turret = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").turret;
        target = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target");
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.NONE);

        for_at = [];
        for_ap = [];
        for_both = [];

        // ammo rack
        for (m of py_iter(vehicle.ai.ammo_rack)) {
            if (py_bool(m.is_gun_magazine)) {
                if (py_bool(py_in(m.ai.compatible_guns, weapon.world_builder_identity))) {
                    if (py_bool((py_len(m.ai.projectiles) > 0))) {
                        if (py_bool((((_t: any) => py_bool(_t) ? (m.ai.use_antipersonnel) : _t)(m.ai.use_antitank)))) {
                            for_both.push(m);
                        } else if (py_bool(m.ai.use_antitank)) {
                            for_at.push(m);
                        } else if (py_bool(m.ai.use_antipersonnel)) {
                            for_ap.push(m);
                        } else {
                            log.add_data("error", `ai_human.think_reload magazine ${py_str(m.name)} unknown use`, true);
                        }
                    }
                }
            }
        }

        for (m of py_iter(vehicle.ai.inventory)) {
            if (py_bool(m.is_gun_magazine)) {
                if (py_bool(py_in(m.ai.compatible_guns, weapon.world_builder_identity))) {
                    if (py_bool((py_len(m.ai.projectiles) > 0))) {
                        if (py_bool((((_t: any) => py_bool(_t) ? (m.ai.use_antipersonnel) : _t)(m.ai.use_antitank)))) {
                            for_both.push(m);
                        } else if (py_bool(m.ai.use_antitank)) {
                            for_at.push(m);
                        } else if (py_bool(m.ai.use_antipersonnel)) {
                            for_ap.push(m);
                        } else {
                            log.add_data("error", `ai_human.think_reload magazine ${py_str(m.name)} unknown use`, true);
                        }
                    }
                }
            }
        }

        new_magazine = null;
        prefer_at = false;
        prefer_ap = false;

        if (py_bool((target === null))) {
            if (py_bool(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "fire_missions"))) {
                prefer_ap = true;
            } else if (py_bool(this.owner.ai.vehicle_targets)) {
                v = py_get(this.owner.ai.vehicle_targets, 0);
                v_armor = py_get(py_mapping_get(v.ai.vehicle_armor, "front", [0]), 0);
                v_pax = py_get(py_mapping_get(v.ai.passenger_compartment_armor, "front", [0]), 0);
                if (py_bool((((_t: any) => py_bool(_t) ? _t : ((v_pax > 2)))((v_armor > 4))))) {
                    prefer_at = true;
                } else {
                    prefer_ap = true;
                }
            } else if (py_bool(this.owner.ai.human_targets)) {
                prefer_ap = true;
            }

        } else if (py_bool(target.is_vehicle)) {
            if (py_bool((py_get(py_get(target.ai.vehicle_armor, "front"), 0) > 4))) {
                prefer_at = true;
            } else {
                prefer_ap = true;
            }
        } else {
            prefer_ap = true;
        }

        stashed_judge = null;
        if (py_bool(py_eq(weapon, turret.ai.primary_weapon))) {
            stashed_judge = py_mapping_pop(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_judge", null, true);
        }
        if (py_bool(prefer_at)) {
            judge = null;
            if (py_bool((((_t: any) => py_bool(_t) ? (target.is_vehicle) : _t)((target !== null))))) {
                judge = target;
            } else if (py_bool((stashed_judge !== null))) {
                judge = stashed_judge;
            } else if (py_bool(this.owner.ai.vehicle_targets)) {
                judge = py_get(this.owner.ai.vehicle_targets, 0);
            }
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((py_len(for_both) > 0)))((py_len(for_at) > 0))))) {
                new_magazine = this.choose_at_magazine(for_at, judge, for_both);
            }

        } else if (py_bool(prefer_ap)) {
            if (py_bool((py_len(for_ap) > 0))) {
                new_magazine = py_get(for_ap, 0);
            } else if (py_bool((py_len(for_both) > 0))) {
                new_magazine = py_get(for_both, 0);
            }
        }

        // if we don't specify a magazine the reload process picks one
        reload_success = this.owner.ai.reload_weapon(weapon, vehicle, new_magazine);
        if (py_bool((reload_success === false))) {
            log.add_data("Error", "ai_human_vehicle_gunner reload failed", true);
        }
    }

}
