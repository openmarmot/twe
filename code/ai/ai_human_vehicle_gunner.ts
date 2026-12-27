/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : vehicle gunner code
 */

import * as random from "../ts_compat/random.js";
import { VehicleCrewAction } from "./ai_human_vehicle_crew_action.js";
import * as math_2d from "../engine/math_2d.js";
import * as log from "../engine/log.js";
import * as penetration_calculator from "../engine/penetration_calculator.js";

// import built in modules

// import custom packages

// dict.get: a stored 0, false, "", or null is a real value, not a miss.
function mapping_get(obj: any, key: string, default_value: any = null): any {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
        return obj[key];
    }
    return default_value;
}

// dict.pop(key, default). A missing key returns the default and leaves the object alone.
function mapping_pop(obj: any, key: string, default_value: any = null): any {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
        const value = obj[key];
        delete obj[key];
        return value;
    }
    return default_value;
}

// Shortest signed turn, in degrees. The divisor is positive, so the remainder
// stays non-negative (Python %, not JavaScript's sign-of-dividend %).
function signed_angle_delta(from_angle: number, to_angle: number): number {
    const span = (to_angle - from_angle) + 180;
    return ((span % 360) + 360) % 360 - 180;
}

function turret_has_full_rotation(turret: any): boolean {
    const range = turret.ai.rotation_range;
    return range[0] === -360 && range[1] === 360;
}

// Hull-relative traverse for a world angle, matching turret_rotation storage:
// [0, 360) on a full ring, otherwise clamped to rotation_range.
function hull_relative_turret_rotation(turret: any, desired_world_angle: number): number {
    const vehicle = turret.ai.vehicle;
    const vehicle_angle = math_2d.get_normalized_angle(vehicle.rotation_angle);
    const target_angle = math_2d.get_normalized_angle(desired_world_angle);
    let rel = signed_angle_delta(vehicle_angle, target_angle);
    if (turret_has_full_rotation(turret)) {
        return math_2d.get_normalized_angle(rel);
    }
    const range = turret.ai.rotation_range;
    if (rel < range[0]) {
        return range[0];
    }
    if (rel > range[1]) {
        return range[1];
    }
    return rel;
}

// Armor faces are [thickness, slope, spaced]. A missing face is unarmored.
function armor_thickness(armor: any, side: string): number {
    const row = Object.prototype.hasOwnProperty.call(armor, side) ? armor[side] : [0];
    return row[0];
}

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

        // ---------------------------------------------------------------------------
        const crew = this.owner.ai.memory.task_vehicle_crew;
        const role = crew.vehicle_role;
        const vehicle = role.vehicle;
        const turret = role.turret;

        // figure out what action we are taking
        // target is None and engage_indirect_fire and fire_missions.
        // an empty mission list is not a mission; the length read is skipped
        // when there is already a direct-fire target or indirect fire is off.
        if (crew.target === null && crew.engage_indirect_fire && crew.fire_missions.length > 0) {
            this.action_engage_indirect_fire();
        }

        const current_action = crew.current_action;
        const waiting_on_driver = [
            VehicleCrewAction.WAITING_FOR_ROTATE,
            VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION,
            VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION,
            VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE,
            VehicleCrewAction.WAITING_FOR_BETTER_ANGLE,
        ].includes(current_action);

        const target = crew.target;
        if (target !== null) {
            if (crew.calculated_turret_angle !== null && !waiting_on_driver) {
                this.action_engage_target();
            } else if ([
                VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE,
                VehicleCrewAction.WAITING_FOR_BETTER_ANGLE,
            ].includes(current_action)) {
                if (turret !== null) {
                    const aim = math_2d.get_rotation(turret.world_coords, target.world_coords);
                    this.rotate_turret(turret, aim);
                }
            }
        } else if (vehicle.ai.current_speed > 5) {
            this.action_align_turret_forward();
        }
    }

    action_align_turret_forward() {
        // ---------------------------------------------------------------------------
        const crew = this.owner.ai.memory.task_vehicle_crew;
        const turret = crew.vehicle_role.turret;
        const vehicle = crew.vehicle_role.vehicle;

        const vehicle_angle = math_2d.get_normalized_angle(vehicle.rotation_angle);
        const current_turret_angle = math_2d.get_normalized_angle(turret.rotation_angle);
        const angle_diff = Math.abs(signed_angle_delta(current_turret_angle, vehicle_angle));

        if (angle_diff > 5) {
            crew.calculated_turret_angle = vehicle.rotation_angle;
            this.rotate_turret(turret, vehicle.rotation_angle);
        }
    }

    action_engage_indirect_fire() {
        // ---------------------------------------------------------------------------
        const crew = this.owner.ai.memory.task_vehicle_crew;
        const turret = crew.vehicle_role.turret;
        const fire_mission = crew.fire_missions[0];

        // rotate turret towards target. true if rotation matches
        if (this.rotate_turret(turret, crew.calculated_turret_angle)) {
            if (turret.ai.handle_fire()) {
                fire_mission.rounds_fired += 1;
            }
        }
    }

    direct_fire_line_of_sight_clear(turret: any, target: any) {
        // Re-check LOS from the turret immediately before a direct-fire shot.
        // Indirect fire skips this: those shells ignore collision.
        const ai = this.owner.ai;
        if ((ai === null) || (ai === undefined)) {
            return true;
        }
        if ((typeof ai.has_line_of_sight !== "function") || (typeof ai._get_nearby_buildings !== "function")) {
            return true;
        }
        if ((turret === null) || (target === null)) {
            return true;
        }
        const distance = math_2d.get_distance(turret.world_coords, target.world_coords);
        const buildings = ai._get_nearby_buildings(distance);
        return ai.has_line_of_sight(target, buildings, turret.world_coords);
    }

    action_engage_target() {
        // thats pretty much it. think can stop the engagement when we've fired enough as indirect fire weapons are fairly slow firing

        // ---------------------------------------------------------------------------
        const crew = this.owner.ai.memory.task_vehicle_crew;
        const target = crew.target;
        // the computed lead on the target
        const turret = crew.vehicle_role.turret;

        // rotate turret towards target. true if rotation matches
        if (this.rotate_turret(turret, crew.calculated_turret_angle)) {
            if (target.is_human) {
                if (target.ai.blood_pressure < 1) {
                    crew.target = null;
                    crew.current_action = VehicleCrewAction.SCANNING;
                    return;
                }
            }
            if (target.is_vehicle) {
                // unoccupied or disabled: drop the target. disabled is read only when still occupied.
                if (target.ai.check_if_vehicle_is_occupied() === false || target.ai.vehicle_disabled) {
                    crew.target = null;
                    crew.current_action = VehicleCrewAction.SCANNING;
                    return;
                }
            }

            // turret may have traversed while the target stepped behind a wall
            if (this.direct_fire_line_of_sight_clear(turret, target) === false) {
                crew.engage_primary_weapon = false;
                crew.engage_coaxial_weapon = false;
                crew.target = null;
                crew.current_action = VehicleCrewAction.SCANNING;
                return;
            }

            // handle bursts and fire weapon
            if (crew.engage_primary_weapon) {
                if (turret.ai.handle_fire()) {
                    this.current_burst += 1;
                }
            }

            if (crew.engage_coaxial_weapon) {
                if (turret.ai.handle_fire_coax()) {
                    this.current_burst += 1;
                }
            }

            if (this.current_burst > this.max_burst) {
                this.current_burst = random.randint(0, (this.max_burst - 3));

                // prevents the next burst from being sent at the same target while bullets are in flight
                // less of an issue with vehicle targets
                crew.target = null;
                crew.current_action = VehicleCrewAction.SCANNING;
            }
        }
    }

    calculate_turret_aim(turret: any, target: any, weapon: any) {
        // calculates the correct turret angle to hit a target - now with angular dispersion

        // ---------------------------------------------------------------------------
        const base_coords = target.world_coords;
        const distance = math_2d.get_distance(turret.world_coords, base_coords);

        // --- Lead calculation (move aim point forward based on target motion) ---
        weapon.ai.calculated_range = (distance + random.randint(0, 500));
        const time_passed = (distance / weapon.ai.muzzle_velocity);

        let aim_coords = base_coords;

        if (target.is_vehicle && target.ai.current_speed > 0) {
            aim_coords = math_2d.moveAlongVector(target.ai.current_speed, aim_coords, target.heading, time_passed);
        }

        if (target.is_human) {
            if (target.ai.in_vehicle()) {
                const vehicle = target.ai.memory.task_vehicle_crew.vehicle_role.vehicle;
                if (vehicle.ai.current_speed > 0) {
                    aim_coords = math_2d.moveAlongVector(vehicle.ai.current_speed, aim_coords, vehicle.heading, time_passed);
                }
            } else if (target.ai.memory.current_task === "task_move_to_location") {
                const destination = target.ai.memory.task_move_to_location.destination;
                aim_coords = math_2d.moveTowardsTarget(target.ai.get_calculated_speed(), aim_coords, destination, time_passed);
            }
        }

        // --- Ideal angle to the led aim point ---
        const ideal_angle = math_2d.get_rotation(turret.world_coords, aim_coords);

        // --- Calculate total angular dispersion (in degrees) ---
        let angular_dispersion = weapon.ai.mechanical_accuracy_deg;

        // Crew stress (shaking hands, etc.)
        if (this.owner.ai.blood_pressure < 100) {
            angular_dispersion += 0.3;
        }
        if (this.owner.ai.blood_pressure < 50) {
            angular_dispersion += 1.5;
        }

        // Distance-based aiming difficulty (harder to range/identify precisely)
        let distance_dispersion = 0.0;
        if (distance > 1000) {
            distance_dispersion += 0.2;
        }
        if (distance > 2000) {
            distance_dispersion += 0.2;
        }
        if (distance > 3000) {
            distance_dispersion += 0.5;
        }
        if (distance > 3500) {
            distance_dispersion += 0.5;
        }

        // --- Optic influence (only affects the distance/aiming component) ---
        const optic = turret.ai.gun_sight;
        if (optic) {
            const multiplier = optic.ai.get_dispersion_multiplier(distance);
            distance_dispersion *= multiplier;
        }
        // Optional close-range penalty already baked into multiplier

        angular_dispersion += distance_dispersion;

        // Minimum dispersion to prevent perfect shots
        angular_dispersion = Math.max(0.05, angular_dispersion);

        // --- Apply random angular error ---
        const angular_error = random.uniform((-(angular_dispersion)), angular_dispersion);
        const final_angle = (ideal_angle + angular_error);

        // --- Store result ---
        this.owner.ai.memory.task_vehicle_crew.calculated_turret_angle = final_angle;
    }

    calculate_turret_aim_indirect(turret: any, target_position: any, weapon: any) {
        // calculates the correct turret angle to hit a target

        // ---------------------------------------------------------------------------
        // guess how long it will take for the bullet to arrive
        const distance = math_2d.get_distance(turret.world_coords, target_position);

        // - determine adjustment -
        let adjust_max = 0;
        adjust_max += weapon.ai.mechanical_accuracy;

        if (this.owner.ai.blood_pressure < 100) {
            adjust_max += 10;
        }
        if (this.owner.ai.blood_pressure < 50) {
            adjust_max += 50;
        }

        if (distance > 1000) {
            adjust_max += 10;
        }
        if (distance > 2000) {
            adjust_max += 20;
        }
        if (distance > 3000) {
            adjust_max += 30;
        }
        if (distance > 3500) {
            adjust_max += 40;
        }

        if (adjust_max < 0) {
            adjust_max = 0;
        }

        // final results
        const aim_coords = [
            (target_position[0] + random.uniform((-(adjust_max)), adjust_max)),
            (target_position[1] + random.uniform((-(adjust_max)), adjust_max)),
        ];

        // we want the projectile to collide so aim point will be a bit past it
        weapon.ai.calculated_range = (distance + random.randint((-(adjust_max)), adjust_max));

        this.owner.ai.memory.task_vehicle_crew.calculated_turret_angle = math_2d.get_rotation(turret.world_coords, aim_coords);
    }

    check_vehicle_turret_rotation_real_angle(rotation_angle: any, turret: any) {
        // checks whether a vehicle turret can rotate to match a world angle

        // ---------------------------------------------------------------------------
        const vehicle_angle = math_2d.get_normalized_angle(turret.ai.vehicle.rotation_angle);
        const target_angle = math_2d.get_normalized_angle(rotation_angle);
        const required_delta = signed_angle_delta(vehicle_angle, target_angle);
        return ((turret.ai.rotation_range[0] <= required_delta) && (required_delta <= turret.ai.rotation_range[1]));
    }

    crew_has_driver(vehicle: any) {
        // True if an occupied driver role exists (do not assume crew[0]).

        // ---------------------------------------------------------------------------
        for (const role of vehicle.ai.vehicle_crew) {
            if (role.is_driver && role.role_occupied) {
                return true;
            }
        }
        return false;
    }

    rotate_turret(turret: any, desired_angle: any) {
        // rotates a turret. returns True/False as to whether the turret is at the desired angle

        // ---------------------------------------------------------------------------
        const current_angle = math_2d.get_normalized_angle(turret.rotation_angle);
        desired_angle = math_2d.get_normalized_angle(desired_angle);

        // Compute shortest signed difference (-180 to +180)
        const diff = signed_angle_delta(current_angle, desired_angle);

        // If close enough, snap to exact angle and stop.
        // turret_rotation must move with the snap; the next vehicle sync
        // rebuilds rotation_angle from hull + turret_rotation.
        if (Math.abs(diff) <= 2) {
            turret.ai.rotation_change = 0;
            turret.ai.aim_rotation = null;
            if (turret.ai.vehicle !== null && turret.ai.vehicle !== undefined) {
                turret.ai.turret_rotation = hull_relative_turret_rotation(
                    turret, desired_angle
                );
                if (typeof turret.ai.sync_to_vehicle === "function") {
                    turret.ai.sync_to_vehicle();
                } else {
                    turret.rotation_angle = desired_angle;
                }
            } else {
                turret.rotation_angle = desired_angle;
            }
            return true;
        }

        // Rotate in the direction of the shortest diff
        // Assumption: positive rotation_change increases angle (e.g., clockwise); adjust signs if your coord system is counterclockwise
        if (diff > 0) {
            turret.ai.handle_rotate_left();
        } else {
            turret.ai.handle_rotate_right();
        }

        // store the hull-relative aim after the traverse command, because
        // handle_rotate_* clears aim_rotation for manual keys
        if (turret.ai.vehicle !== null && turret.ai.vehicle !== undefined) {
            turret.ai.aim_rotation = hull_relative_turret_rotation(
                turret, desired_angle
            );
        }

        return false;
    }

    think() {
        // think - called by ai_human_vehicle.update_task_vehicle_crew

        // ---------------------------------------------------------------------------
        const crew = this.owner.ai.memory.task_vehicle_crew;
        const vehicle = crew.vehicle_role.vehicle;
        const turret = crew.vehicle_role.turret;

        if (turret === null) {
            console.log(`turret none in ${vehicle.name}, role ${crew.vehicle_role.role_name}`);
            for (const b of vehicle.ai.vehicle_crew) {
                console.log(` role: ${b.role_name} is_driver: ${b.is_driver ? "True" : "False"} is_gunner: ${b.is_gunner ? "True" : "False"} is_commander ${b.is_commander ? "True" : "False"}`);
            }
        }

        // reset engagement commands
        crew.engage_primary_weapon = false;
        crew.engage_coaxial_weapon = false;
        crew.engage_indirect_fire = false;

        // watchdog: don't sit in a driver wait forever (stuck rotate, no-op
        // flank, or driver never picking up the request). back off and re-evaluate.
        const current_action = crew.current_action;
        const rotate_waits = [VehicleCrewAction.WAITING_FOR_ROTATE, VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION];
        const reposition_waits = [VehicleCrewAction.WAITING_FOR_BETTER_ANGLE, VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE, VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION];
        if (rotate_waits.includes(current_action) || reposition_waits.includes(current_action)) {
            const wait_start = mapping_get(crew, "wait_start_time", 0);
            if (wait_start === 0) {
                crew.wait_start_time = this.owner.world.world_seconds;
            } else {
                const elapsed = (this.owner.world.world_seconds - wait_start);
                if (rotate_waits.includes(current_action) && elapsed > this.wait_timeout) {
                    crew.rotate_cooldown_until = (this.owner.world.world_seconds + 4);
                    crew.target = null;
                    crew.current_action = VehicleCrewAction.SCANNING;
                    mapping_pop(crew, "wait_start_time", null);
                    return;
                }
                if (reposition_waits.includes(current_action) && elapsed > this.reposition_wait_timeout) {
                    crew.current_action = VehicleCrewAction.NONE;
                    mapping_pop(crew, "wait_start_time", null);
                }
            }
        } else {
            mapping_pop(crew, "wait_start_time", null);
        }

        // handle the reloading action
        if (crew.current_action === VehicleCrewAction.RELOADING_PRIMARY) {
            if (this.reload_is_still_useful(turret.ai.primary_weapon, vehicle) === false) {
                this.cancel_reload();
                return;
            }
            if (((this.owner.world.world_seconds - crew.reload_start_time) > turret.ai.primary_weapon_reload_speed)) {
                crew.current_action = VehicleCrewAction.NONE;
                this.think_reload(turret.ai.primary_weapon);
                // the belts just changed. decide the next action on the next think,
                // so this same pass cannot start another reload immediately.
                return;
            } else {
                return;
            }
        }
        if (crew.current_action === VehicleCrewAction.RELOADING_COAX) {
            if (this.reload_is_still_useful(turret.ai.coaxial_weapon, vehicle) === false) {
                this.cancel_reload();
                return;
            }
            if (((this.owner.world.world_seconds - crew.reload_start_time) > turret.ai.coaxial_weapon_reload_speed)) {
                crew.current_action = VehicleCrewAction.NONE;
                this.think_reload(turret.ai.coaxial_weapon);
                return;
            } else {

                return;
            }
        }

        let out_of_ammo_primary = false;
        let out_of_ammo_coax = false;
        const turret_jammed = turret.ai.turret_jammed;
        let weapons_damaged = false;
        let weapons_jammed = false;

        // check main gun ammo
        let [ammo_gun, ammo_inventory] = this.owner.ai.check_ammo(turret.ai.primary_weapon, vehicle);
        if (ammo_gun === 0) {
            if (ammo_inventory > 0) {
                const judge = crew.target;
                if (judge !== null && judge.is_vehicle) {
                    crew.reload_judge = judge;
                }
                crew.reload_start_time = this.owner.world.world_seconds;
                crew.current_action = VehicleCrewAction.RELOADING_PRIMARY;
                crew.target = null;
                return;
            } else {
                out_of_ammo_primary = true;
            }
        }

        // check coax ammo
        if (turret.ai.coaxial_weapon !== null) {
            [ammo_gun, ammo_inventory] = this.owner.ai.check_ammo(turret.ai.coaxial_weapon, vehicle);
            if (ammo_gun === 0) {
                if (ammo_inventory > 0) {
                    crew.reload_start_time = this.owner.world.world_seconds;
                    crew.current_action = VehicleCrewAction.RELOADING_COAX;
                    crew.target = null;
                    return;
                } else {
                    out_of_ammo_coax = true;
                }
            }
        } else {
            out_of_ammo_coax = true;
        }

        // check weapons
        if (turret.ai.primary_weapon) {
            if (turret.ai.primary_weapon.ai.damaged) {
                weapons_damaged = true;
            }
            if (turret.ai.primary_weapon.ai.action_jammed) {
                weapons_jammed = true;
            }
        }
        if (turret.ai.coaxial_weapon) {
            if (turret.ai.coaxial_weapon.ai.damaged) {
                out_of_ammo_coax = true;
            }
            if (turret.ai.coaxial_weapon.ai.action_jammed) {
                weapons_jammed = true;
            }
        }

        // special case
        if (out_of_ammo_primary && turret.ai.primary_turret) {
            vehicle.ai.vehicle_out_of_ammo = true;
        }

        if (out_of_ammo_coax && out_of_ammo_primary) {
            crew.current_action = VehicleCrewAction.OUT_OF_AMMO;
            crew.target = null;
            return;
        }

        if (turret_jammed) {
            crew.current_action = VehicleCrewAction.TURRET_JAMMED;
            crew.target = null;
            return;
        }

        // need to figure out what we do if anything for a damaged coax
        if (weapons_damaged) {
            crew.current_action = VehicleCrewAction.WEAPONS_DAMAGED;
            crew.target = null;
            return;
        }

        if (weapons_jammed) {
            if (crew.current_action === VehicleCrewAction.CLEARING_JAM) {
                if (turret.ai.primary_weapon) {
                    if (turret.ai.primary_weapon.ai.action_jammed) {
                        this.owner.ai.speak("fixing jammed gun");
                        turret.ai.primary_weapon.ai.action_jammed = false;
                    }
                }
                if (turret.ai.coaxial_weapon) {
                    if (turret.ai.coaxial_weapon.ai.action_jammed) {
                        this.owner.ai.speak("fixing jammed gun");
                        turret.ai.coaxial_weapon.ai.action_jammed = false;
                    }
                }
                crew.current_action = VehicleCrewAction.SCANNING;
            } else {
                // this should then flow through to getting a new target
                crew.current_action = VehicleCrewAction.CLEARING_JAM;
                crew.target = null;
                // wait for a bit to simulate fixing.
                // on the next loop it will be fixed
                crew.think_interval = random.uniform(25, 45);
                return;
            }
        }

        if (crew.target === null) {
            let target = null;
            if (turret.ai.primary_weapon.ai.direct_fire) {
                if (turret.ai.primary_weapon.ai.use_antitank) {
                    target = this.owner.ai.get_target(false, true);
                } else {
                    target = this.owner.ai.get_target(true, false);
                }
                if (target !== null) {
                    crew.target = target;
                }
            } else if (turret.ai.coaxial_weapon) {
                if (turret.ai.coaxial_weapon.ai.direct_fire) {
                    target = this.owner.ai.get_target(true, false);
                }
            }
        }

        // we have a target, lets think about it in more detail
        if (crew.target !== null) {
            this.think_examine_target(out_of_ammo_primary, out_of_ammo_coax);
        } else if (crew.fire_missions != null && crew.fire_missions.length > 0 && out_of_ammo_primary === false) {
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

        // ---------------------------------------------------------------------------
        const [ammo_gun] = this.owner.ai.check_ammo(weapon, vehicle);
        if (ammo_gun === 0) {
            return true;
        }
        const crew = this.owner.ai.memory.task_vehicle_crew;
        const missions = mapping_get(crew, "fire_missions", null);
        // missing key is null. an empty list is not a mission. a stored 0/false/"" is not one either.
        if (Array.isArray(missions) && missions.length > 0) {
            return true;
        }
        // human_targets or vehicle_targets. An empty list is not a target.
        if (this.owner.ai.human_targets.length > 0 || this.owner.ai.vehicle_targets.length > 0) {
            return true;
        }
        return false;
    }

    cancel_reload() {
        // drop a reload and the target that caused it

        // ---------------------------------------------------------------------------
        const crew = this.owner.ai.memory.task_vehicle_crew;
        crew.current_action = VehicleCrewAction.SCANNING;
        crew.target = null;
        mapping_pop(crew, "reload_judge", null);
    }

    think_examine_target(out_of_ammo_primary: any, out_of_ammo_coax: any) {
        // thinking about the current target after other things have been thought about

        // ---------------------------------------------------------------------------
        const crew = this.owner.ai.memory.task_vehicle_crew;
        const vehicle = crew.vehicle_role.vehicle;
        const turret = crew.vehicle_role.turret;
        const target = crew.target;

        // check whether target is still a threat
        if (target.is_human) {
            if (target.ai.blood_pressure < 1) {
                crew.target = null;
                crew.current_action = VehicleCrewAction.SCANNING;
                return;
            }
        } else if (target.is_vehicle) {
            if (target.ai.check_if_vehicle_is_occupied() === false || target.ai.vehicle_disabled) {
                crew.target = null;
                crew.current_action = VehicleCrewAction.SCANNING;
                return;
            }
        }

        // a loaded full-caliber AP round stays put when it can penetrate.
        // subcaliber is loaded only when that round cannot, and is put back
        // once a full-caliber round can.
        if (target.is_vehicle && out_of_ammo_primary === false) {
            if (this.swap_at_round(turret.ai.primary_weapon, vehicle, target)) {
                return;
            }
        }

        // check rotation
        const rotation_angle = math_2d.get_rotation(turret.world_coords, target.world_coords);
        const rotation_check = this.check_vehicle_turret_rotation_real_angle(rotation_angle, turret);

        // check engagement for each weapon
        let engage_primary = false;
        let engage_primary_reason = "";
        let engage_coaxial = false;
        if (out_of_ammo_primary === false) {
            const engagement = this.owner.ai.calculate_engagement(turret.ai.primary_weapon, target);
            engage_primary = engagement[0];
            engage_primary_reason = engagement[1];

            // this is necessary to force a reload if we are
            // trying to engage a vehicle with HE and have compatible AT in the inventory
            // otherwise the gunner will just drop all vehicle targets because he can't pen
            if (engage_primary === false && target.is_vehicle) {
                if (engage_primary_reason === "") {
                    if (turret.ai.primary_weapon.ai.magazine) {
                        if (turret.ai.primary_weapon.ai.magazine.ai.use_antitank === false) {
                            for (const m of vehicle.ai.ammo_rack) {
                                if (m.ai.compatible_guns.includes(turret.ai.primary_weapon.world_builder_identity)) {
                                    if (m.ai.projectiles.length > 0) {
                                        if (m.ai.use_antitank) {
                                            if (random.randint(0, 1) === 0) {
                                                engage_primary = true;
                                                break;
                                            }
                                            crew.reload_start_time = this.owner.world.world_seconds;
                                            crew.current_action = VehicleCrewAction.RELOADING_PRIMARY;
                                            return;
                                        }
                                    }
                                }
                            }
                        }
                    }
                } else if (engage_primary_reason === "need to get closer to penetrate") {
                    if (turret.ai.primary_turret) {
                        if (this.crew_has_driver(vehicle)) {
                            crew.think_interval = random.uniform(0.5, 1);
                            crew.current_action = VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE;
                            crew.current_action_details = `Waiting for driver to close distance with ${target.name}`;
                            return;
                        }
                    }
                } else if (engage_primary_reason === "need better angle") {
                    if (vehicle.ai.is_towed_gun) {
                        const cooldown = mapping_get(crew, "rotate_cooldown_until", 0);
                        if (
                            rotation_check === false
                            && turret.ai.primary_turret
                            && this.crew_has_driver(vehicle)
                            && this.owner.world.world_seconds >= cooldown
                        ) {
                            crew.think_interval = random.uniform(1.5, 2);
                            crew.current_action = VehicleCrewAction.WAITING_FOR_ROTATE;
                            return;
                        }
                        if (turret.ai.primary_weapon) {
                            this.calculate_turret_aim(turret, target, turret.ai.primary_weapon);
                        }
                        crew.think_interval = random.uniform(0.5, 1);
                        crew.current_action = VehicleCrewAction.SCANNING;
                        crew.current_action_details = `Holding fire on ${target.name}; the gun stays put`;
                        return;
                    }
                    if (turret.ai.primary_turret) {
                        if (this.crew_has_driver(vehicle)) {
                            crew.think_interval = random.uniform(0.5, 1);
                            crew.current_action = VehicleCrewAction.WAITING_FOR_BETTER_ANGLE;
                            crew.current_action_details = `Waiting for driver to get a better angle on ${target.name}`;
                            return;
                        }
                    }
                }
            }

            // if we can't pen occasionally send a round out anyways.
            if (engage_primary === false && engage_primary_reason === "") {
                if (random.randint(0, 4) === 0) {
                    engage_primary = true;
                }
            }

            // Force reload if we have a pure AT round loaded on a soft/0-armor vehicle
            // (the missing half of the HE->AT logic above). HE is far more effective
            // on unarmored targets; this also helps when capacity>1 mags are in use.
            if (target.is_vehicle) {
                const v_armor = armor_thickness(target.ai.vehicle_armor, "front");
                const v_pax = armor_thickness(target.ai.passenger_compartment_armor, "front");
                if (v_armor <= 4 && v_pax <= 2) {
                    if (turret.ai.primary_weapon.ai.magazine) {
                        const mag = turret.ai.primary_weapon.ai.magazine;
                        if (mag.ai.use_antitank) {
                            let has_he = false;
                            for (const container of [vehicle.ai.ammo_rack, vehicle.ai.inventory]) {
                                for (const m of container) {
                                    if (m.is_gun_magazine) {
                                        if (m.ai.compatible_guns.includes(turret.ai.primary_weapon.world_builder_identity)) {
                                            if (m.ai.projectiles.length > 0) {
                                                if (m.ai.use_antipersonnel && m.ai.use_antitank === false) {
                                                    has_he = true;
                                                    break;
                                                }
                                            }
                                        }
                                    }
                                }
                                if (has_he) {
                                    break;
                                }
                            }
                            if (has_he) {
                                crew.reload_start_time = this.owner.world.world_seconds;
                                crew.current_action = VehicleCrewAction.RELOADING_PRIMARY;
                                return;
                            }
                        }
                    }
                }
            }
        }

        // out_of_ammo_coax will be true if there is no coax, or the coax is damaged
        if (out_of_ammo_coax === false) {
            const engagement = this.owner.ai.calculate_engagement(turret.ai.coaxial_weapon, target);
            engage_coaxial = engagement[0];
        }

        if (rotation_check) {
            if (engage_primary) {
                if (engage_coaxial) {
                    if (target.is_human) {
                        engage_primary = false;
                    }
                } else if (target.is_human) {
                    if (turret.ai.primary_weapon.ai.magazine) {
                        if (turret.ai.primary_weapon.ai.magazine.ai.use_antipersonnel === false) {
                            engage_primary = false;
                        }
                    }
                }
            }

            // save the engagement commands for the gunner actions
            crew.engage_primary_weapon = engage_primary;
            crew.engage_coaxial_weapon = engage_coaxial;
            turret.ai.primary_weapon.ai.indirect_fire_mode = false;

            if (engage_primary) {
                this.calculate_turret_aim(turret, target, turret.ai.primary_weapon);
                let target_name = target.name;
                if (target.is_human) {
                    target_name = "soldiers";
                }
                this.owner.ai.add_journal_entry(`Firing ${turret.ai.primary_weapon.name} at ${target_name}`);
                crew.current_action = VehicleCrewAction.ENGAGING;
                crew.current_action_details = `Engaging ${target_name}`;
                return;
            }
            if (engage_coaxial) {
                this.calculate_turret_aim(turret, target, turret.ai.coaxial_weapon);
                let target_name = target.name;
                if (target.is_human) {
                    target_name = "soldiers";
                }
                this.owner.ai.add_journal_entry(`Firing coax at ${target_name}`);
                crew.current_action = VehicleCrewAction.ENGAGING;
                crew.current_action_details = `Engaging ${target_name}`;
                return;
            }
        }

        // - results: rotation issue
        if (rotation_check === false) {
            if (turret.ai.primary_turret) {
                if (engage_primary || engage_coaxial) {
                    const cooldown = mapping_get(crew, "rotate_cooldown_until", 0);
                    if (this.crew_has_driver(vehicle) && this.owner.world.world_seconds >= cooldown) {
                        // infantry only asks the driver to rotate half the time. vehicles always do.
                        if (target.is_vehicle || random.randint(0, 1) === 1) {
                            crew.think_interval = random.uniform(1.5, 2);
                            crew.current_action = VehicleCrewAction.WAITING_FOR_ROTATE;
                            return;
                        }
                    }
                }
            }
        }

        // default
        crew.target = null;
        crew.current_action = VehicleCrewAction.SCANNING;
    }

    think_fire_mission() {
        // indirect fire mission

        // ---------------------------------------------------------------------------
        const crew = this.owner.ai.memory.task_vehicle_crew;
        const turret = crew.vehicle_role.turret;
        const fire_mission = crew.fire_missions[0];

        // getting this far means we have ammo for the primary weapon and a fire mission

        // check if the fire mission is complete
        if (fire_mission.rounds_fired >= fire_mission.rounds_requested) {
            crew.fire_missions.shift();
            return;
        }

        // range ?
        const distance = math_2d.get_distance(this.owner.world_coords, fire_mission.world_coords);
        if (distance > turret.ai.primary_weapon.ai.indirect_range) {
            crew.think_interval = random.uniform(1.5, 2);
            crew.current_action = VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION;
            return;
        }

        // turret rotation ?
        // check rotation
        const rotation_angle = math_2d.get_rotation(turret.world_coords, fire_mission.world_coords);
        const rotation_check = this.check_vehicle_turret_rotation_real_angle(rotation_angle, turret);

        if (rotation_check === false) {
            crew.think_interval = random.uniform(1.5, 2);
            crew.current_action = VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION;
            return;
        }

        // ensure we have HE loaded for indirect fire
        if (turret.ai.primary_weapon.ai.magazine) {
            const mag = turret.ai.primary_weapon.ai.magazine;
            if (mag.ai.use_antitank && !mag.ai.use_antipersonnel) {
                crew.reload_start_time = this.owner.world.world_seconds;
                crew.current_action = VehicleCrewAction.RELOADING_PRIMARY;
                return;
            }
        }

        this.calculate_turret_aim_indirect(turret, fire_mission.world_coords, turret.ai.primary_weapon);
        crew.engage_indirect_fire = true;
        turret.ai.primary_weapon.ai.indirect_fire_mode = true;
        // gotta think of a better word, but 'Engaging' triggers the driver to wait
        crew.current_action = VehicleCrewAction.ENGAGING;
    }

    think_idle() {
        // think about what to do when we have no other tasks

        // ---------------------------------------------------------------------------
        const crew = this.owner.ai.memory.task_vehicle_crew;
        if ([
            VehicleCrewAction.WAITING_FOR_ROTATE,
            VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION,
            VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION,
            VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE,
            VehicleCrewAction.WAITING_FOR_BETTER_ANGLE,
        ].includes(crew.current_action)) {
            crew.current_action = VehicleCrewAction.SCANNING;
        }
    }

    magazine_projectile_type(magazine: any) {
        // projectile name loaded in a magazine, or None

        // ---------------------------------------------------------------------------
        if (magazine === null || magazine.ai.projectiles.length === 0) {
            return null;
        }
        return magazine.ai.projectiles[0].ai.projectile_type;
    }

    is_subcaliber(projectile_type: any) {
        // tungsten core. full-caliber AP is preferred when it can penetrate

        // ---------------------------------------------------------------------------
        if (projectile_type === null) {
            return false;
        }
        const data = mapping_get(penetration_calculator.projectile_data, projectile_type, null);
        if (data === null) {
            return false;
        }
        return data["projectile_material"] === "tungsten";
    }

    magazine_can_pen_vehicle(magazine: any, target: any) {
        // True if this round can penetrate the faced hull or casemate

        // ---------------------------------------------------------------------------
        const projectile = magazine.ai.projectiles[0];
        const distance = math_2d.get_distance(this.owner.world_coords, target.world_coords);
        const rotation_angle = math_2d.get_rotation(this.owner.world_coords, target.world_coords);
        const hit = math_2d.calculate_hit_side(target.rotation_angle, rotation_angle);
        const hit_side = hit[0];
        const relative_angle = hit[1];
        for (const armor_dict of [target.ai.passenger_compartment_armor, target.ai.vehicle_armor]) {
            const penetrated = penetration_calculator.calculate_penetration(projectile, distance, "steel", armor_dict[hit_side], hit_side, relative_angle);
            if (penetrated[0]) {
                return true;
            }
        }
        return false;
    }

    choose_at_magazine(magazines: any, target: any, heat_magazines: any = null) {
        // full-caliber AP, then HEAT, then subcaliber, whichever can penetrate

        // ---------------------------------------------------------------------------
        if (heat_magazines === null) {
            heat_magazines = [];
        }
        const standard = [];
        const subcaliber = [];
        for (const magazine of magazines) {
            const projectile_type = this.magazine_projectile_type(magazine);
            if (this.is_subcaliber(projectile_type)) {
                subcaliber.push(magazine);
            } else {
                standard.push(magazine);
            }
        }

        if (target !== null && target.is_vehicle) {
            for (const magazine of standard) {
                if (this.magazine_can_pen_vehicle(magazine, target)) {
                    return magazine;
                }
            }
            for (const magazine of heat_magazines) {
                if (this.magazine_can_pen_vehicle(magazine, target)) {
                    return magazine;
                }
            }
            for (const magazine of subcaliber) {
                if (this.magazine_can_pen_vehicle(magazine, target)) {
                    return magazine;
                }
            }
        }

        // nothing penetrates: keep a full-caliber round rather than spending HEAT or tungsten
        if (standard.length > 0) {
            return standard[0];
        }
        if (subcaliber.length > 0) {
            return subcaliber[0];
        }
        if (heat_magazines.length > 0) {
            return heat_magazines[0];
        }
        return null;
    }

    swap_at_round(weapon: any, vehicle: any, target: any) {
        // start a reload when the loaded AT round is the wrong type. returns bool

        // ---------------------------------------------------------------------------
        if (weapon === null || weapon.ai.magazine === null) {
            return false;
        }
        const loaded = weapon.ai.magazine;
        // plain HE stays on its own reload path. HEAT is use_antitank and use_antipersonnel.
        if (loaded.ai.use_antitank === false) {
            return false;
        }
        // soft vehicles are reloaded to HE by the caller
        const v_armor = armor_thickness(target.ai.vehicle_armor, "front");
        const v_pax = armor_thickness(target.ai.passenger_compartment_armor, "front");
        if (v_armor <= 4 && v_pax <= 2) {
            return false;
        }

        const at_magazines = [];
        const heat_magazines = [];
        for (const container of [vehicle.ai.ammo_rack, vehicle.ai.inventory]) {
            for (const magazine of container) {
                if (magazine.is_gun_magazine === false) {
                    continue;
                }
                if (!magazine.ai.compatible_guns.includes(weapon.world_builder_identity)) {
                    continue;
                }
                if (magazine.ai.projectiles.length === 0) {
                    continue;
                }
                if (magazine.ai.use_antitank === false) {
                    continue;
                }
                if (magazine.ai.use_antipersonnel) {
                    heat_magazines.push(magazine);
                } else {
                    at_magazines.push(magazine);
                }
            }
        }
        const chosen = this.choose_at_magazine(at_magazines, target, heat_magazines);
        if (chosen === null) {
            return false;
        }
        const loaded_type = this.magazine_projectile_type(loaded);
        const chosen_type = this.magazine_projectile_type(chosen);
        if (loaded_type === chosen_type) {
            return false;
        }

        const loaded_pens = this.magazine_can_pen_vehicle(loaded, target);
        const chosen_pens = this.magazine_can_pen_vehicle(chosen, target);
        // the belt in the gun already penetrates. leave it there.
        if (loaded_pens) {
            return false;
        }
        // neither belt penetrates. keep a full-caliber AP round.
        // tungsten and HEAT are still put away for that full-caliber belt.
        if (chosen_pens === false) {
            if (this.is_subcaliber(loaded_type) === false && loaded.ai.use_antipersonnel === false) {
                return false;
            }
        }

        this.owner.ai.memory.task_vehicle_crew.reload_start_time = this.owner.world.world_seconds;
        this.owner.ai.memory.task_vehicle_crew.current_action = VehicleCrewAction.RELOADING_PRIMARY;
        return true;
    }

    think_reload(weapon: any) {
        // think about how we want to reload

        // ---------------------------------------------------------------------------
        const crew = this.owner.ai.memory.task_vehicle_crew;
        const vehicle = crew.vehicle_role.vehicle;
        const turret = crew.vehicle_role.turret;
        const target = crew.target;
        crew.current_action = VehicleCrewAction.NONE;

        const for_at = [];
        const for_ap = [];
        const for_both = [];

        // ammo rack
        for (const m of vehicle.ai.ammo_rack) {
            if (m.is_gun_magazine) {
                if (m.ai.compatible_guns.includes(weapon.world_builder_identity)) {
                    if (m.ai.projectiles.length > 0) {
                        if (m.ai.use_antitank && m.ai.use_antipersonnel) {
                            for_both.push(m);
                        } else if (m.ai.use_antitank) {
                            for_at.push(m);
                        } else if (m.ai.use_antipersonnel) {
                            for_ap.push(m);
                        } else {
                            log.add_data("error", `ai_human.think_reload magazine ${m.name} unknown use`, true);
                        }
                    }
                }
            }
        }

        for (const m of vehicle.ai.inventory) {
            if (m.is_gun_magazine) {
                if (m.ai.compatible_guns.includes(weapon.world_builder_identity)) {
                    if (m.ai.projectiles.length > 0) {
                        if (m.ai.use_antitank && m.ai.use_antipersonnel) {
                            for_both.push(m);
                        } else if (m.ai.use_antitank) {
                            for_at.push(m);
                        } else if (m.ai.use_antipersonnel) {
                            for_ap.push(m);
                        } else {
                            log.add_data("error", `ai_human.think_reload magazine ${m.name} unknown use`, true);
                        }
                    }
                }
            }
        }

        let new_magazine = null;
        let prefer_at = false;
        let prefer_ap = false;

        if (target === null) {
            if (crew.fire_missions != null && crew.fire_missions.length > 0) {
                prefer_ap = true;
            } else if (this.owner.ai.vehicle_targets.length > 0) {
                const v = this.owner.ai.vehicle_targets[0];
                const v_armor = armor_thickness(v.ai.vehicle_armor, "front");
                const v_pax = armor_thickness(v.ai.passenger_compartment_armor, "front");
                if (v_armor > 4 || v_pax > 2) {
                    prefer_at = true;
                } else {
                    prefer_ap = true;
                }
            } else if (this.owner.ai.human_targets.length > 0) {
                prefer_ap = true;
            }

        } else if (target.is_vehicle) {
            if (target.ai.vehicle_armor.front[0] > 4) {
                prefer_at = true;
            } else {
                prefer_ap = true;
            }
        } else {
            prefer_ap = true;
        }

        let stashed_judge = null;
        if (weapon === turret.ai.primary_weapon) {
            stashed_judge = mapping_pop(crew, "reload_judge", null);
        }
        if (prefer_at) {
            let judge = null;
            if (target !== null && target.is_vehicle) {
                judge = target;
            } else if (stashed_judge !== null) {
                judge = stashed_judge;
            } else if (this.owner.ai.vehicle_targets.length > 0) {
                judge = this.owner.ai.vehicle_targets[0];
            }
            if (for_at.length > 0 || for_both.length > 0) {
                new_magazine = this.choose_at_magazine(for_at, judge, for_both);
            }

        } else if (prefer_ap) {
            if (for_ap.length > 0) {
                new_magazine = for_ap[0];
            } else if (for_both.length > 0) {
                new_magazine = for_both[0];
            }
        }

        // if we don't specify a magazine the reload process picks one
        const reload_success = this.owner.ai.reload_weapon(weapon, vehicle, new_magazine);
        if (reload_success === false) {
            log.add_data("Error", "ai_human_vehicle_gunner reload failed", true);
        }
    }

}
