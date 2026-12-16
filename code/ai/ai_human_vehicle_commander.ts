/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : vehicle commander code
 */

import { PyDict, py_bool, py_catch, py_eq, py_get, py_getattr, py_hasattr, py_in, py_is_dict, py_items, py_iter, py_len, py_list_pop, py_mapping_get, py_max_key, py_min_key, py_set, py_slice, py_sort_inplace, py_str } from "../ts_compat/py_runtime.js";
import { py_floordiv, py_mod, py_int } from "../ts_compat/python_semantics.js";

import * as random from "../ts_compat/random.js";
import { VehicleCrewAction } from "./ai_human_vehicle_crew_action.js";
import * as math from "../ts_compat/math.js";
import * as math_2d from "../engine/math_2d.js";
import * as log from "../engine/log.js";
import * as penetration_calculator from "../engine/penetration_calculator.js";
import { VehicleOrder } from "../engine/vehicle_order.js";
import { TacticalOrder } from "../engine/tactical_order.js";
import { FireMission } from "../engine/fire_mission.js";

// import built in modules

// import custom packages

export class AIHumanVehicleCommander {
    /**
     * vehicle commander role AI
     */

    owner: any;

    constructor(owner: any) {
        this.owner = owner;
    }

    think() {
        // commander role
        let vehicle_role: any;
        let vehicle: any;
        let dual_role_gunner: any;
        let primary_gunner_role: any;
        let indirect_gunner_role: any;
        let role: any;

        // ---------------------------------------------------------------------------
        vehicle_role = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role");
        vehicle = vehicle_role.vehicle;
        // dual-role commander/gunner shares task_vehicle_crew memory with gunner code.
        // never reset current_action in that case - it would clobber ENGAGING / reload / etc.
        dual_role_gunner = vehicle_role.is_gunner;
        if (py_bool(!(py_bool(dual_role_gunner)))) {
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.MONITORING);
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(5, 15));
        }

        // determine what the primary weapon is and primary gunner is
        primary_gunner_role = null;
        indirect_gunner_role = null;
        for (role of py_iter(vehicle.ai.vehicle_crew)) {
            if (py_bool((((_t: any) => py_bool(_t) ? (role.role_occupied) : _t)(role.is_gunner)))) {
                if (py_bool(role.turret)) {
                    if (py_bool(role.turret.ai.primary_turret)) {
                        if (py_bool(role.turret.ai.primary_weapon.ai.direct_fire)) {
                            primary_gunner_role = role;
                        }
                        if (py_bool(role.turret.ai.primary_weapon.ai.indirect_fire)) {
                            indirect_gunner_role = role;
                        }
                    }
                }
            }
        }

        // self-preservation check - runs before any gunner-directed movement or fire mission logic.
        // If we ordered a retreat, skip the gunner role handlers so they don't immediately
        // countermand it by requesting new fire missions or positioning moves.
        if (py_bool(this.think_vehicle_position(vehicle))) {
            return;
        }

        if (py_bool(primary_gunner_role)) {
            this.think_primary_gunner_role(vehicle, primary_gunner_role);
        }

        if (py_bool(indirect_gunner_role)) {
            this.think_indirect_gunner_role(vehicle, indirect_gunner_role);
        }
    }

    get_indirect_fire_targets(vehicle: any) {
        // get best indirect fire target - trusts evaluate_targets for filtering, vehicles first
        let vehicle_coords: any;
        let valid_targets: any;
        let target: any;
        let top_armor: any;
        let distance: any;
        let best_vehicle: any;
        let density_map: any;
        let human: any;
        let key: any;
        let best_cluster_key: any;
        let best_cluster_humans: any;

        // ---------------------------------------------------------------------------
        vehicle_coords = vehicle.world_coords;

        // VEHICLE PRIORITY: process vehicles first to avoid redundant human distance checks
        valid_targets = [];

        for (target of py_iter(this.owner.ai.vehicle_targets)) {
            if (py_bool(!(py_bool(target.ai.vehicle_disabled)))) {
                top_armor = py_get(py_mapping_get(target.ai.passenger_compartment_armor, "top", [0]), 0);
                if (py_bool((top_armor < 10))) {
                    if (py_bool(target.ai.check_if_vehicle_is_occupied())) {
                        distance = math_2d.get_distance(vehicle_coords, target.world_coords);
                        if (py_bool((distance > 1000))) {
                            valid_targets.push({"obj": target, "distance": distance});
                        }
                    }
                }
            }
        }

        // VEHICLE CHECK: return if we have valid vehicles
        if (py_bool(valid_targets)) {
            if (py_bool((py_len(valid_targets) < 5))) {
                py_sort_inplace(valid_targets, (t) => (py_get(t, "distance")), false);
                return py_iter(py_slice(valid_targets, null, 1)).map((t) => (py_get(t, "obj")));
            }

            // Find best vehicle (closest)
            best_vehicle = py_min_key(valid_targets, (t) => (py_get(t, "distance")));
            return [py_get(best_vehicle, "obj")];
        }

        // FALLBACK: HUMAN PRIORITY (only if no good vehicles)
        for (target of py_iter(this.owner.ai.human_targets)) {
            distance = math_2d.get_distance(vehicle_coords, target.world_coords);
            if (py_bool((distance > 1000))) {
                valid_targets.push({"obj": target, "distance": distance});
            }
        }

        // HUMAN CLUSTERING: group by density
        if (py_bool(!(py_bool(valid_targets)))) {
            return [];
        }

        // DENSITY MAP (500-unit buckets) - only for humans
        density_map = new PyDict();
        for (human of py_iter(valid_targets)) {
            key = [py_int(py_floordiv(py_get(py_get(human, "obj").world_coords, 0), 500)), py_int(py_floordiv(py_get(py_get(human, "obj").world_coords, 1), 500))];
            py_set(density_map, key, (py_mapping_get(density_map, key, 0) + 1));
        }

        // find best cluster with most humans
        best_cluster_key = py_get(py_max_key(py_items(density_map), (kv) => (py_get(kv, 1))), 0);

        // get humans in best cluster
        best_cluster_humans = py_iter(valid_targets).filter((h) => (py_bool(py_eq([py_int(py_floordiv(py_get(py_get(h, "obj").world_coords, 0), 500)), py_int(py_floordiv(py_get(py_get(h, "obj").world_coords, 1), 500))], best_cluster_key)))).map((h) => (h));

        // sort cluster by distance
        py_sort_inplace(best_cluster_humans, (t) => (py_get(t, "distance")), false);

        return [py_get(py_get(best_cluster_humans, 0), "obj")];
    }

    calculate_indirect_target_coords(target: any, scatter_radius: any = 500) {
        // add random scatter to target coordinates for indirect fire
        let cluster_count: any;
        let other_target: any;
        let dist: any;
        let adjusted_scatter: any;
        let angle: any;
        let offset: any;
        let offset_x: any;
        let offset_y: any;
        let target_coords: any;

        // ---------------------------------------------------------------------------
        cluster_count = 1;
        for (other_target of py_iter(this.owner.ai.human_targets)) {
            if (py_bool((((_t: any) => py_bool(_t) ? (!(py_eq(other_target, target))) : _t)((other_target.ai.blood_pressure >= 1))))) {
                dist = math_2d.get_distance(target.world_coords, other_target.world_coords);
                if (py_bool((dist < 1000))) {
                    cluster_count += 1;
                }
            }
        }

        // more scatter for larger clusters (more realistic for area fire)
        adjusted_scatter = (scatter_radius * (0.5 + (cluster_count * 0.2)));
        angle = random.uniform(0, (2 * math.pi));
        offset = random.uniform(0, adjusted_scatter);
        offset_x = (offset * math.cos(angle));
        offset_y = (offset * math.sin(angle));

        target_coords = [(py_get(target.world_coords, 0) + offset_x), (py_get(target.world_coords, 1) + offset_y)];

        return target_coords;
    }

    calculate_mission_ttl(target: any) {
        // calculate mission expiration time based on target movement
        let base_ttl: any;
        let ttl_multiplier: any;
        let ttl_adjustment: any;
        let ttl: any;
        let vehicle: any;

        // ---------------------------------------------------------------------------
        base_ttl = random.uniform(30, 180);

        // reduce TTL if target is moving
        if (py_bool((((_t: any) => py_bool(_t) ? ((target.ai.current_speed > 0)) : _t)(target.is_vehicle)))) {
            ttl_multiplier = 0.5;
            ttl_adjustment = random.uniform((-(30)), 0);
            ttl = ((base_ttl * ttl_multiplier) + ttl_adjustment);
        } else if (py_bool((((_t: any) => py_bool(_t) ? (target.ai.in_vehicle()) : _t)(target.is_human)))) {
            vehicle = py_get(py_get(target.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
            if (py_bool((vehicle.ai.current_speed > 0))) {
                ttl_multiplier = 0.7;
                ttl_adjustment = random.uniform((-(20)), 0);
                ttl = ((base_ttl * ttl_multiplier) + ttl_adjustment);
            } else {
                ttl = (base_ttl + random.uniform((-(30)), 0));
            }
        } else {
            ttl = base_ttl;
        }

        // clamp TTL between 15 and 300 seconds
        ttl = Math.max(15, Math.min(300, ttl));

        return (this.owner.world.world_seconds + ttl);
    }

    think_indirect_gunner_role(vehicle: any, indirect_gunner_role: any) {
        // think of commander actions related to indirect gunner role
        let fire_missions: any;
        let fire_mission: any;
        let old_dist: any;
        let valid_targets: any;
        let best_target: any;
        let target_coords: any;
        let ttl: any;
        let new_mission: any;

        // ---------------------------------------------------------------------------
        if (py_bool(!(py_in(py_get(indirect_gunner_role.human.ai.memory, "task_vehicle_crew"), "fire_missions")))) {
            py_set(py_get(indirect_gunner_role.human.ai.memory, "task_vehicle_crew"), "fire_missions", []);
        }

        // always check existing fire mission for validity
        fire_missions = py_get(py_get(indirect_gunner_role.human.ai.memory, "task_vehicle_crew"), "fire_missions");

        if (py_bool(fire_missions)) {
            fire_mission = py_get(fire_missions, 0);

            // check if mission is complete
            if (py_bool((fire_mission.rounds_fired >= fire_mission.rounds_requested))) {
                py_list_pop(fire_missions, 0);
                return;
            }

            // check if mission is expired
            if (py_bool((this.owner.world.world_seconds > fire_mission.expiration_time))) {
                py_list_pop(fire_missions, 0);
                return;
            }

            // check if target is still valid (alive)
            if (py_bool((fire_mission.target_obj !== null))) {
                if (py_bool(fire_mission.target_obj.is_human)) {
                    if (py_bool((fire_mission.target_obj.ai.blood_pressure < 1))) {
                        py_list_pop(fire_missions, 0);
                        return;
                    }
                }

                if (py_bool(fire_mission.target_obj.is_vehicle)) {
                    if (py_bool(!(py_bool(fire_mission.target_obj.ai.check_if_vehicle_is_occupied())))) {
                        py_list_pop(fire_missions, 0);
                        return;
                    }
                }

                // check if target moved beyond acceptable distance
                if (py_bool((fire_mission.target_obj !== null))) {
                    old_dist = math_2d.get_distance(fire_mission.world_coords, fire_mission.target_obj.world_coords);
                    if (py_bool((old_dist > 1500))) {
                        py_list_pop(fire_missions, 0);
                        return;
                    }
                }
            }

            return;
        }

        // mission is invalid or doesn't exist: find new targets
        valid_targets = this.get_indirect_fire_targets(vehicle);

        if (py_bool(!(py_bool(valid_targets)))) {
            return;
        }

        // select best target by density (first in sorted list)
        best_target = py_get(valid_targets, 0);

        // calculate target coordinates with scatter
        target_coords = this.calculate_indirect_target_coords(best_target);

        // calculate TTL
        ttl = this.calculate_mission_ttl(best_target);

        // create new FireMission
        new_mission = new FireMission(target_coords, ttl, best_target);

        // add to gunner's fire_missions list
        fire_missions.push(new_mission);

        // optional speech
        if (py_bool(py_eq(random.randint(0, 10), 0))) {
            this.owner.ai.speak("Gunner, fire mission assigned to ");
        }
    }

    think_primary_gunner_role(vehicle: any, primary_gunner_role: any) {
        // think of commander actions related to primary_gunner_role
        let max_threat_score: any;
        let biggest_threat: any;
        let our_front_armor: any;
        let v: any;
        let armor: any;
        let penetration: any;
        let distance: any;
        let threat_score: any;
        let gunner_mem: any;
        let is_dual_role: any;
        let engage_primary: any;
        let engage_primary_reason: any;
        let rot_min: any;
        let rot_max: any;
        let gunner_action: any;
        let hull_face: any;
        let rotation_required: any;
        let rotation_fuzzyness: any;
        let current_angle: any;
        let desired_angle: any;
        let diff: any;

        // ---------------------------------------------------------------------------
        max_threat_score = 0;
        biggest_threat = null;
        our_front_armor = py_get(py_get(vehicle.ai.vehicle_armor, "front"), 0);

        for (v of py_iter(this.owner.ai.vehicle_targets)) {
            armor = py_get(py_mapping_get(v.ai.vehicle_armor, "front", [0]), 0);

            if (py_bool(py_eq(py_len(v.ai.turrets), 0))) {
                penetration = 0;
            } else {
                distance = math_2d.get_distance(vehicle.world_coords, v.world_coords);
                penetration = v.ai.get_primary_gun_penetration(distance);
            }

            // weight penetration more heavily - a vehicle with a big gun is more dangerous
            threat_score = (armor + (penetration * 2));

            // filter vehicles that cannot penetrate our armor
            // if they have no penetration capability, only consider them if heavily armored
            // (armored vehicles without loaded guns are still potential threats)
            if (py_bool((((_t: any) => py_bool(_t) ? ((penetration < our_front_armor)) : _t)((penetration > 0))))) {
                if (py_bool((armor < 30))) {
                    continue;
                }
            }

            // minimum threshold to filter out soft-skinned vehicles with no guns
            if (py_bool((threat_score < 10))) {
                continue;
            }

            if (py_bool((threat_score > max_threat_score))) {
                max_threat_score = threat_score;
                biggest_threat = v;
            }
        }

        if (py_bool(biggest_threat)) {
            gunner_mem = py_get(primary_gunner_role.human.ai.memory, "task_vehicle_crew");
            // dual-role: commander is also this gunner (T-34-76 etc). Shared memory means
            // hull-rotate WAITING_FOR_ROTATE and long think_interval would block shooting.
            is_dual_role = py_eq(primary_gunner_role.human, this.owner);

            // check if we are already engaging the target
            if (py_bool(!(py_eq(py_get(gunner_mem, "target"), biggest_threat)))) {
                const _unpack = this.owner.ai.calculate_engagement(primary_gunner_role.turret.ai.primary_weapon, biggest_threat);
                engage_primary = _unpack[0];
                engage_primary_reason = _unpack[1];
                if (py_bool((((_t: any) => py_bool(_t) ? (!(py_eq(py_get(gunner_mem, "target"), biggest_threat))) : _t)(engage_primary)))) {
                    py_set(gunner_mem, "target", biggest_threat);
                    if (py_bool(!(py_bool(is_dual_role)))) {
                        this.owner.ai.speak(`Gunner, prioritize the ${py_str(biggest_threat.name)} `);
                    }
                }
            }

            // hull reorientation for armor facing - dedicated commander only.
            // dual-role must keep gunner current_action / think_interval intact so the
            // 360 turret can engage immediately instead of parking in WAITING_FOR_ROTATE.
            // note - separate 360 gunners are not blocked by this; hull face still helps
            // (best armor + smaller silhouette) when the trade is one we can accept.
            if (py_bool(!(py_bool(is_dual_role)))) {
                if (py_bool((py_get(py_mapping_get(biggest_threat.ai.vehicle_armor, "front", [0]), 0) > 30))) {
                    const _unpack = primary_gunner_role.turret.ai.rotation_range;
                    rot_min = _unpack[0];
                    rot_max = _unpack[1];
                    if (py_bool(((rot_max - rot_min) >= 360))) {
                        gunner_action = py_get(gunner_mem, "current_action");
                        if (py_bool(py_in([VehicleCrewAction.WAITING_FOR_BETTER_ANGLE, VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE, VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION, VehicleCrewAction.WAITING_FOR_ROTATE], gunner_action))) {
                            hull_face = false;
                        } else {
                            hull_face = this.can_pen_target_front(primary_gunner_role.turret.ai.primary_weapon, vehicle, biggest_threat);
                        }
                        if (py_bool(hull_face)) {
                            rotation_required = math_2d.get_rotation(vehicle.world_coords, biggest_threat.world_coords);
                            v = vehicle.rotation_angle;
                            rotation_fuzzyness = 5;
                            // rotate if we are NOT currently roughly facing the target
                            current_angle = math_2d.get_normalized_angle(v);
                            desired_angle = math_2d.get_normalized_angle(rotation_required);
                            diff = (py_mod(((desired_angle - current_angle) + 180), 360) - 180);
                            if (py_bool((Math.abs(diff) > rotation_fuzzyness))) {
                                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "calculated_vehicle_angle", rotation_required);
                                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.WAITING_FOR_ROTATE);
                            }
                        }
                    }
                }

                // push rethink so we aren't immediately changing the order
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(15, 25));
            }

            return;
        }
    }

    can_pen_target_front(weapon: any, vehicle: any, target: any) {
        // True if loaded AP would pen target front armor at current range (ideal hit).
        let distance: any;
        let projectile: any;
        let penetration: any;
        let _: any;

        // ---------------------------------------------------------------------------
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((weapon.ai.magazine === null)))((weapon === null))))) {
            return false;
        }
        if (py_bool(py_eq(py_len(weapon.ai.magazine.ai.projectiles), 0))) {
            return false;
        }
        if (py_bool(!(py_bool(target.is_vehicle)))) {
            return true;
        }

        distance = math_2d.get_distance(vehicle.world_coords, target.world_coords);
        projectile = py_get(weapon.ai.magazine.ai.projectiles, 0);
        const _unpack = penetration_calculator.calculate_penetration(projectile, distance, "steel", py_get(target.ai.passenger_compartment_armor, "front"), "front", 180);
        penetration = _unpack[0];
        return penetration;
    }

    think_vehicle_position(vehicle: any) {
        // self-preservation: assess nearby threats using sorted target lists and order retreat to spawn if vehicle is too vulnerable.
        //
        //         Returns True if a retreat order was issued (caller should skip the rest of commander think).
        //         Returns False if no action was taken.
        //         
        let existing: any;
        let role: any;
        let driver_order: any;
        let human_targets: any;
        let vehicle_targets: any;
        let front_armor: any;
        let passenger_armor: any;
        let top_armor: any;
        let is_open_top: any;
        let has_direct_fire_armament: any;
        let is_vulnerable: any;
        let threat_score: any;
        let target: any;
        let distance: any;
        let penetration: any;
        let flee_modifier: any;
        let effective_threat: any;
        let spawn_location: any;
        let retreat_coords: any;
        let vehicle_order: any;
        let vcrew_mem: any;

        // ---------------------------------------------------------------------------
        existing = py_mapping_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order");
        if (py_bool((((_t: any) => py_bool(_t) ? (existing.is_retreat) : _t)((existing !== null))))) {
            return true;
        }
        for (role of py_iter(vehicle.ai.vehicle_crew)) {
            if (py_bool((((_t: any) => py_bool(_t) ? (role.is_driver) : _t)(role.role_occupied)))) {
                driver_order = py_mapping_get(py_get(role.human.ai.memory, "task_vehicle_crew"), "vehicle_order");
                if (py_bool((((_t: any) => py_bool(_t) ? (driver_order.is_retreat) : _t)((driver_order !== null))))) {
                    return true;
                }
            }
        }

        // human_targets and vehicle_targets are already sorted closest-first by evaluate_targets
        human_targets = this.owner.ai.human_targets;
        vehicle_targets = this.owner.ai.vehicle_targets;

        if (py_bool((((_t: any) => py_bool(_t) ? (!(py_bool(vehicle_targets))) : _t)(!(py_bool(human_targets)))))) {
            return false;
        }

        // our vehicle characteristics for threat assessment
        front_armor = (py_bool(py_hasattr(vehicle.ai, "vehicle_armor")) ? (py_get(py_mapping_get(vehicle.ai.vehicle_armor, "front", [0]), 0)) : (0));
        passenger_armor = py_getattr(vehicle.ai, "passenger_compartment_armor", {}, true);
        top_armor = (py_bool((py_is_dict(passenger_armor))) ? (py_get(py_mapping_get(passenger_armor, "top", [0]), 0)) : (0));
        is_open_top = py_getattr(vehicle.ai, "open_top", false, true);

        // does this vehicle have any direct-fire main armament? (mortar carriers like 251/2 do not)
        has_direct_fire_armament = false;
        for (role of py_iter(vehicle.ai.vehicle_crew)) {
            if (py_bool((((_t: any) => py_bool(_t) ? (role.turret.ai.primary_weapon) : _t)((((_t: any) => py_bool(_t) ? (role.turret) : _t)((((_t: any) => py_bool(_t) ? (role.role_occupied) : _t)(role.is_gunner)))))))) {
                if (py_bool(role.turret.ai.primary_weapon.ai.direct_fire)) {
                    has_direct_fire_armament = true;
                    break;
                }
            }
        }

        // base vulnerability: soft skin, open top, or pure support vehicle (no way to fight back at close range)
        is_vulnerable = (((_t: any) => py_bool(_t) ? _t : (!(py_bool(has_direct_fire_armament))))((((_t: any) => py_bool(_t) ? _t : (is_open_top))((((_t: any) => py_bool(_t) ? _t : ((top_armor < 10)))((front_armor < 25)))))));

        if (py_bool(!(py_bool(is_vulnerable)))) {
            return false;
        }

        // --- threat scoring (humans first per request, then first ~4 vehicles) ---
        threat_score = 0;

        // human targets - very close infantry is lethal to open/soft vehicles even without penetration
        for (target of py_iter(py_slice(human_targets, null, 3))) {
            distance = math_2d.get_distance(vehicle.world_coords, target.world_coords);
            if (py_bool((distance < 600))) {
                threat_score += 35;
            } else if (py_bool((distance < 1200))) {
                threat_score += 20;
            } else if (py_bool((distance < 1800))) {
                threat_score += 8;
            }
        }

        // vehicle targets - first 4 closest (use similar penetration logic to think_primary_gunner_role)
        for (target of py_iter(py_slice(vehicle_targets, null, 4))) {
            distance = math_2d.get_distance(vehicle.world_coords, target.world_coords);
            if (py_bool((distance > 2200))) {
                continue;
            }

            penetration = 0;
            if (py_bool((py_len(py_getattr(target.ai, "turrets", [], true)) > 0))) {
                try {
                    penetration = target.ai.get_primary_gun_penetration(distance);
                } catch (_err) {
                    if (py_catch(_err, ["AttributeError", "TypeError", "KeyError"])) {
                        penetration = 0;
                    } else {
                        throw _err;
                    }
                }
            }

            // high threat if they can hurt us or are dangerously close
            if (py_bool((((_t: any) => py_bool(_t) ? _t : ((distance < 900)))((penetration >= (front_armor * 0.5)))))) {
                threat_score += (py_bool((distance < 700)) ? (28) : (18));
            } else if (py_bool((penetration > 0))) {
                threat_score += 10;
            } else if (py_bool((distance < 1100))) {
                threat_score += 6;
            }
        }

        if (py_bool((threat_score < 25))) {
            return false;
        }

        // morale check - low morale makes retreat much more likely
        flee_modifier = 0;
        if (py_bool((this.owner.ai.morale_check() === false))) {
            flee_modifier = 25;
        } else if (py_bool((this.owner.ai.morale < 60))) {
            flee_modifier = 15;
        }

        effective_threat = (threat_score + flee_modifier);

        // final gate: only retreat on clearly high threat for this vulnerable vehicle
        if (py_bool((effective_threat < 40))) {
            return false;
        }

        // --- issue retreat order toward spawn with +/- 400 randomness ---
        spawn_location = this.owner.ai.squad.faction_tactical.spawn_location;
        if (py_bool((spawn_location === null))) {
            return false;
        }

        retreat_coords = math_2d.randomize_coordinates(spawn_location, 400);

        vehicle_order = new VehicleOrder();
        vehicle_order.order_drive_to_coords = true;
        vehicle_order.world_coords = retreat_coords;
        // keep the crew in the vehicle on arrival (we are retreating to safety, not dropping off)
        vehicle_order.exit_vehicle_when_finished = false;
        vehicle_order.is_retreat = true;

        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order", vehicle_order);

        this.owner.ai.speak("Driver, fall back!");
        this.owner.ai.add_journal_entry(`Retreating ${py_str(vehicle.name)} due to threat (score ${py_str(py_int(effective_threat))})`);

        // cancel any active indirect fire missions so we stop trying to close for positioning
        for (role of py_iter(vehicle.ai.vehicle_crew)) {
            if (py_bool(role.role_occupied)) {
                vcrew_mem = py_mapping_get(role.human.ai.memory, "task_vehicle_crew", {});
                if (py_bool(py_in(vcrew_mem, "fire_missions"))) {
                    py_set(vcrew_mem, "fire_missions", []);
                }
            }
        }

        // slow commander re-evaluation while we are moving out
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(6.0, 12.0));

        return true;
    }

}
