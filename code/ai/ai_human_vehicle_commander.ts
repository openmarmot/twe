/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : vehicle commander code
 */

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

const HAS_OWN = Object.prototype.hasOwnProperty;

// Gunner actions where the hull must not be turned out from under the gun.
const HULL_WAIT_ACTIONS = [
    VehicleCrewAction.WAITING_FOR_BETTER_ANGLE,
    VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE,
    VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION,
    VehicleCrewAction.WAITING_FOR_ROTATE,
];

// dict.get: a stored 0 / false / "" / null is a real value, not a miss.
function mapping_get(obj: any, key: string, default_value: any): any {
    if (obj != null && HAS_OWN.call(obj, key)) {
        return obj[key];
    }
    return default_value;
}

// Armor faces are [thickness, slope, spaced]. A missing face is [0].
function armor_mm(armor: any, side: string): number {
    const plate = mapping_get(armor, side, [0]);
    return plate[0];
}

// getattr(obj, name, default). `in` sees inherited fields; null does not throw.
function getattr(obj: any, name: string, default_value: any): any {
    if (obj != null && (typeof obj === "object" || typeof obj === "function") && (name in obj)) {
        return obj[name];
    }
    return default_value;
}

// Plain dicts only. Class instances stay non-dicts even with no fields.
function is_plain_object(value: any): boolean {
    if (value == null || typeof value !== "object" || Array.isArray(value)) {
        return false;
    }
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}

// Floor division. The bucket id string turns -0 into "0", so -0 and 0 share a bucket.
function bucket_key(coords: any): string {
    const x = Math.floor(coords[0] / 500);
    const y = Math.floor(coords[1] / 500);
    return x + "," + y;
}

// Ascending numeric sort. Equal keys keep their original order.
function sort_by_distance(rows: any[]): void {
    rows.sort((a, b) => {
        const da = a["distance"];
        const db = b["distance"];
        if (da < db) {
            return -1;
        }
        if (da > db) {
            return 1;
        }
        return 0;
    });
}

// First minimum wins when distances tie.
function closest_row(rows: any[]): any {
    let best = rows[0];
    let best_d = best["distance"];
    for (let i = 1; i < rows.length; i++) {
        const d = rows[i]["distance"];
        if (d < best_d) {
            best = rows[i];
            best_d = d;
        }
    }
    return best;
}

// except (AttributeError, TypeError, KeyError). Native TypeError counts as both
// TypeError and AttributeError. PyError carries the same names on .kind.
function is_lookup_error(err: any): boolean {
    if (err instanceof TypeError) {
        return true;
    }
    if (err instanceof Error) {
        const kind = (err as { kind?: string }).kind;
        return kind === "AttributeError" || kind === "TypeError" || kind === "KeyError";
    }
    return false;
}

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

        // ---------------------------------------------------------------------------
        const crew = this.owner.ai.memory["task_vehicle_crew"];
        const vehicle_role = crew["vehicle_role"];
        const vehicle = vehicle_role.vehicle;
        // dual-role commander/gunner shares task_vehicle_crew memory with gunner code.
        // never reset current_action in that case - it would clobber ENGAGING / reload / etc.
        const dual_role_gunner = vehicle_role.is_gunner;
        if (!dual_role_gunner) {
            crew["current_action"] = VehicleCrewAction.MONITORING;
            crew["think_interval"] = random.uniform(5, 15);
        }

        // determine what the primary weapon is and primary gunner is
        let primary_gunner_role = null;
        let indirect_gunner_role = null;
        for (const role of vehicle.ai.vehicle_crew) {
            if (role.is_gunner && role.role_occupied) {
                if (role.turret) {
                    if (role.turret.ai.primary_turret) {
                        if (role.turret.ai.primary_weapon.ai.direct_fire) {
                            primary_gunner_role = role;
                        }
                        if (role.turret.ai.primary_weapon.ai.indirect_fire) {
                            indirect_gunner_role = role;
                        }
                    }
                }
            }
        }

        // self-preservation check - runs before any gunner-directed movement or fire mission logic.
        // If we ordered a retreat, skip the gunner role handlers so they don't immediately
        // countermand it by requesting new fire missions or positioning moves.
        if (this.think_vehicle_position(vehicle)) {
            return;
        }

        if (primary_gunner_role) {
            this.think_primary_gunner_role(vehicle, primary_gunner_role);
        }

        if (indirect_gunner_role) {
            this.think_indirect_gunner_role(vehicle, indirect_gunner_role);
        }
    }

    get_indirect_fire_targets(vehicle: any) {
        // get best indirect fire target. uses spotted lists that skip the
        // direct-fire building LOS filter, because indirect shells ignore collision
        // ---------------------------------------------------------------------------
        const vehicle_coords = vehicle.world_coords;

        // VEHICLE PRIORITY: process vehicles first to avoid redundant human distance checks
        const valid_targets = [];

        const vehicle_targets = Array.isArray(this.owner.ai.indirect_vehicle_targets)
            ? this.owner.ai.indirect_vehicle_targets
            : this.owner.ai.vehicle_targets;
        const human_targets = Array.isArray(this.owner.ai.indirect_human_targets)
            ? this.owner.ai.indirect_human_targets
            : this.owner.ai.human_targets;

        for (const target of vehicle_targets) {
            if (!target.ai.vehicle_disabled) {
                const top_armor = armor_mm(target.ai.passenger_compartment_armor, "top");
                if (top_armor < 10) {
                    if (target.ai.check_if_vehicle_is_occupied()) {
                        const distance = math_2d.get_distance(vehicle_coords, target.world_coords);
                        if (distance > 1000) {
                            valid_targets.push({"obj": target, "distance": distance});
                        }
                    }
                }
            }
        }

        // VEHICLE CHECK: return if we have valid vehicles
        if (valid_targets.length > 0) {
            if (valid_targets.length < 5) {
                sort_by_distance(valid_targets);
                return [valid_targets[0]["obj"]];
            }

            // Find best vehicle (closest)
            const best_vehicle = closest_row(valid_targets);
            return [best_vehicle["obj"]];
        }

        // FALLBACK: HUMAN PRIORITY (only if no good vehicles)
        for (const target of human_targets) {
            const distance = math_2d.get_distance(vehicle_coords, target.world_coords);
            if (distance > 1000) {
                valid_targets.push({"obj": target, "distance": distance});
            }
        }

        // HUMAN CLUSTERING: group by density
        if (valid_targets.length === 0) {
            return [];
        }

        // DENSITY MAP (500-unit buckets) - only for humans.
        // Keys are "x,y" bucket ids. Insertion order matches the old tuple dict,
        // and the first maximum wins a tie.
        const density_map = new Map<string, number>();
        for (const human of valid_targets) {
            const key = bucket_key(human["obj"].world_coords);
            const prev = density_map.has(key) ? density_map.get(key) : 0;
            density_map.set(key, prev + 1);
        }

        // find best cluster with most humans
        let best_cluster_key = "";
        let best_count = 0;
        let found = false;
        for (const [key, count] of density_map) {
            if (!found || count > best_count) {
                best_cluster_key = key;
                best_count = count;
                found = true;
            }
        }

        // get humans in best cluster
        const best_cluster_humans = valid_targets.filter((h) => bucket_key(h["obj"].world_coords) === best_cluster_key);

        // sort cluster by distance
        sort_by_distance(best_cluster_humans);

        return [best_cluster_humans[0]["obj"]];
    }

    calculate_indirect_target_coords(target: any, scatter_radius: any = 500) {
        // add random scatter to target coordinates for indirect fire
        // ---------------------------------------------------------------------------
        let cluster_count = 1;
        for (const other_target of this.owner.ai.human_targets) {
            if (other_target.ai.blood_pressure >= 1 && other_target !== target) {
                const dist = math_2d.get_distance(target.world_coords, other_target.world_coords);
                if (dist < 1000) {
                    cluster_count += 1;
                }
            }
        }

        // more scatter for larger clusters (more realistic for area fire)
        const adjusted_scatter = (scatter_radius * (0.5 + (cluster_count * 0.2)));
        const angle = random.uniform(0, (2 * math.pi));
        const offset = random.uniform(0, adjusted_scatter);
        const offset_x = (offset * math.cos(angle));
        const offset_y = (offset * math.sin(angle));

        const target_coords = [(target.world_coords[0] + offset_x), (target.world_coords[1] + offset_y)];

        return target_coords;
    }

    calculate_mission_ttl(target: any) {
        // calculate mission expiration time based on target movement
        // ---------------------------------------------------------------------------
        const base_ttl = random.uniform(30, 180);

        // reduce TTL if target is moving
        let ttl: number;
        if (target.is_vehicle && target.ai.current_speed > 0) {
            const ttl_multiplier = 0.5;
            const ttl_adjustment = random.uniform((-(30)), 0);
            ttl = ((base_ttl * ttl_multiplier) + ttl_adjustment);
        } else if (target.is_human && target.ai.in_vehicle()) {
            const vehicle = target.ai.memory["task_vehicle_crew"]["vehicle_role"].vehicle;
            if (vehicle.ai.current_speed > 0) {
                const ttl_multiplier = 0.7;
                const ttl_adjustment = random.uniform((-(20)), 0);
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
        // ---------------------------------------------------------------------------
        const gunner_crew = indirect_gunner_role.human.ai.memory["task_vehicle_crew"];
        if (!HAS_OWN.call(gunner_crew, "fire_missions")) {
            gunner_crew["fire_missions"] = [];
        }

        // always check existing fire mission for validity
        const fire_missions = gunner_crew["fire_missions"];

        // An empty list is "no mission", the same as a missing one was before the assignment above.
        if (fire_missions.length > 0) {
            const fire_mission = fire_missions[0];

            // check if mission is complete
            if (fire_mission.rounds_fired >= fire_mission.rounds_requested) {
                fire_missions.shift();
                return;
            }

            // check if mission is expired
            if (this.owner.world.world_seconds > fire_mission.expiration_time) {
                fire_missions.shift();
                return;
            }

            // check if target is still valid (alive)
            if (fire_mission.target_obj !== null) {
                if (fire_mission.target_obj.is_human) {
                    if (fire_mission.target_obj.ai.blood_pressure < 1) {
                        fire_missions.shift();
                        return;
                    }
                }

                if (fire_mission.target_obj.is_vehicle) {
                    if (!fire_mission.target_obj.ai.check_if_vehicle_is_occupied()) {
                        fire_missions.shift();
                        return;
                    }
                }

                // check if target moved beyond acceptable distance
                if (fire_mission.target_obj !== null) {
                    const old_dist = math_2d.get_distance(fire_mission.world_coords, fire_mission.target_obj.world_coords);
                    if (old_dist > 1500) {
                        fire_missions.shift();
                        return;
                    }
                }
            }

            return;
        }

        // mission is invalid or doesn't exist: find new targets
        const valid_targets = this.get_indirect_fire_targets(vehicle);

        if (valid_targets.length === 0) {
            return;
        }

        // select best target by density (first in sorted list)
        const best_target = valid_targets[0];

        // calculate target coordinates with scatter
        const target_coords = this.calculate_indirect_target_coords(best_target);

        // calculate TTL
        const ttl = this.calculate_mission_ttl(best_target);

        // create new FireMission
        const new_mission = new FireMission(target_coords, ttl, best_target);

        // add to gunner's fire_missions list
        fire_missions.push(new_mission);

        // optional speech
        if (random.randint(0, 10) === 0) {
            this.owner.ai.speak("Gunner, fire mission assigned to ");
        }
    }

    think_primary_gunner_role(vehicle: any, primary_gunner_role: any) {
        // think of commander actions related to primary_gunner_role
        // ---------------------------------------------------------------------------
        let max_threat_score = 0;
        let biggest_threat = null;
        const our_front_armor = vehicle.ai.vehicle_armor["front"][0];

        for (const v of this.owner.ai.vehicle_targets) {
            const armor = armor_mm(v.ai.vehicle_armor, "front");

            let penetration: number;
            if (v.ai.turrets.length === 0) {
                penetration = 0;
            } else {
                const distance = math_2d.get_distance(vehicle.world_coords, v.world_coords);
                penetration = v.ai.get_primary_gun_penetration(distance);
            }

            // weight penetration more heavily - a vehicle with a big gun is more dangerous
            const threat_score = (armor + (penetration * 2));

            // filter vehicles that cannot penetrate our armor
            // if they have no penetration capability, only consider them if heavily armored
            // (armored vehicles without loaded guns are still potential threats)
            if (penetration > 0 && penetration < our_front_armor) {
                if (armor < 30) {
                    continue;
                }
            }

            // minimum threshold to filter out soft-skinned vehicles with no guns
            if (threat_score < 10) {
                continue;
            }

            if (threat_score > max_threat_score) {
                max_threat_score = threat_score;
                biggest_threat = v;
            }
        }

        if (biggest_threat) {
            const gunner_mem = primary_gunner_role.human.ai.memory["task_vehicle_crew"];
            // dual-role: commander is also this gunner (T-34-76 etc). Shared memory means
            // hull-rotate WAITING_FOR_ROTATE and long think_interval would block shooting.
            const is_dual_role = primary_gunner_role.human === this.owner;

            // check if we are already engaging the target
            if (gunner_mem["target"] !== biggest_threat) {
                const engage = this.owner.ai.calculate_engagement(primary_gunner_role.turret.ai.primary_weapon, biggest_threat);
                const engage_primary = engage[0];
                if (engage_primary && gunner_mem["target"] !== biggest_threat) {
                    gunner_mem["target"] = biggest_threat;
                    if (!is_dual_role) {
                        this.owner.ai.speak(`Gunner, prioritize the ${biggest_threat.name} `);
                    }
                }
            }

            // hull reorientation for armor facing - dedicated commander only.
            // dual-role must keep gunner current_action / think_interval intact so the
            // 360 turret can engage immediately instead of parking in WAITING_FOR_ROTATE.
            // note - separate 360 gunners are not blocked by this; hull face still helps
            // (best armor + smaller silhouette) when the trade is one we can accept.
            if (!is_dual_role) {
                if (armor_mm(biggest_threat.ai.vehicle_armor, "front") > 30) {
                    const rotation_range = primary_gunner_role.turret.ai.rotation_range;
                    const rot_min = rotation_range[0];
                    const rot_max = rotation_range[1];
                    if ((rot_max - rot_min) >= 360) {
                        const gunner_action = gunner_mem["current_action"];
                        let hull_face: any;
                        if (HULL_WAIT_ACTIONS.includes(gunner_action)) {
                            hull_face = false;
                        } else {
                            hull_face = this.can_pen_target_front(primary_gunner_role.turret.ai.primary_weapon, vehicle, biggest_threat);
                        }
                        if (hull_face) {
                            const rotation_required = math_2d.get_rotation(vehicle.world_coords, biggest_threat.world_coords);
                            const vehicle_angle = vehicle.rotation_angle;
                            const rotation_fuzzyness = 5;
                            // rotate if we are NOT currently roughly facing the target
                            const current_angle = math_2d.get_normalized_angle(vehicle_angle);
                            const desired_angle = math_2d.get_normalized_angle(rotation_required);
                            // Remainder takes the sign of the divisor, so a turn across 0 degrees stays small.
                            const raw = (desired_angle - current_angle) + 180;
                            const diff = ((((raw % 360) + 360) % 360) - 180);
                            if (Math.abs(diff) > rotation_fuzzyness) {
                                const crew = this.owner.ai.memory["task_vehicle_crew"];
                                crew["calculated_vehicle_angle"] = rotation_required;
                                crew["current_action"] = VehicleCrewAction.WAITING_FOR_ROTATE;
                            }
                        }
                    }
                }

                // push rethink so we aren't immediately changing the order
                this.owner.ai.memory["task_vehicle_crew"]["think_interval"] = random.uniform(15, 25);
            }

            return;
        }
    }

    can_pen_target_front(weapon: any, vehicle: any, target: any) {
        // True if loaded AP would pen target front armor at current range (ideal hit).
        // ---------------------------------------------------------------------------
        if (weapon === null || weapon.ai.magazine === null) {
            return false;
        }
        if (weapon.ai.magazine.ai.projectiles.length === 0) {
            return false;
        }
        if (!target.is_vehicle) {
            return true;
        }

        const distance = math_2d.get_distance(vehicle.world_coords, target.world_coords);
        const projectile = weapon.ai.magazine.ai.projectiles[0];
        const penetration = penetration_calculator.calculate_penetration(
            projectile,
            distance,
            "steel",
            target.ai.passenger_compartment_armor["front"],
            "front",
            180,
        )[0];
        return penetration;
    }

    think_vehicle_position(vehicle: any) {
        // self-preservation: assess nearby threats using sorted target lists and order retreat to spawn if vehicle is too vulnerable.
        //
        //         Returns True if a retreat order was issued (caller should skip the rest of commander think).
        //         Returns False if no action was taken.
        //
        // ---------------------------------------------------------------------------
        const crew = this.owner.ai.memory["task_vehicle_crew"];
        const existing = mapping_get(crew, "vehicle_order", null);
        if (existing !== null && existing.is_retreat) {
            return true;
        }
        for (const role of vehicle.ai.vehicle_crew) {
            if (role.role_occupied && role.is_driver) {
                const driver_order = mapping_get(role.human.ai.memory["task_vehicle_crew"], "vehicle_order", null);
                if (driver_order !== null && driver_order.is_retreat) {
                    return true;
                }
            }
        }

        // human_targets and vehicle_targets are already sorted closest-first by evaluate_targets
        const human_targets = this.owner.ai.human_targets;
        const vehicle_targets = this.owner.ai.vehicle_targets;

        if (human_targets.length === 0 && vehicle_targets.length === 0) {
            return false;
        }

        // our vehicle characteristics for threat assessment
        const front_armor = (vehicle.ai != null && "vehicle_armor" in vehicle.ai)
            ? armor_mm(vehicle.ai.vehicle_armor, "front")
            : 0;
        const passenger_armor = getattr(vehicle.ai, "passenger_compartment_armor", {});
        const top_armor = is_plain_object(passenger_armor) ? armor_mm(passenger_armor, "top") : 0;
        const is_open_top = getattr(vehicle.ai, "open_top", false);

        // does this vehicle have any direct-fire main armament? (mortar carriers like 251/2 do not)
        let has_direct_fire_armament = false;
        for (const role of vehicle.ai.vehicle_crew) {
            if (role.is_gunner && role.role_occupied && role.turret && role.turret.ai.primary_weapon) {
                if (role.turret.ai.primary_weapon.ai.direct_fire) {
                    has_direct_fire_armament = true;
                    break;
                }
            }
        }

        // base vulnerability: soft skin, open top, or pure support vehicle (no way to fight back at close range)
        const is_vulnerable = front_armor < 25 || top_armor < 10 || is_open_top || !has_direct_fire_armament;

        if (!is_vulnerable) {
            return false;
        }

        // --- threat scoring (humans first per request, then first ~4 vehicles) ---
        let threat_score = 0;

        // human targets - very close infantry is lethal to open/soft vehicles even without penetration
        for (const target of human_targets.slice(0, 3)) {
            const distance = math_2d.get_distance(vehicle.world_coords, target.world_coords);
            if (distance < 600) {
                threat_score += 35;
            } else if (distance < 1200) {
                threat_score += 20;
            } else if (distance < 1800) {
                threat_score += 8;
            }
        }

        // vehicle targets - first 4 closest (use similar penetration logic to think_primary_gunner_role)
        for (const target of vehicle_targets.slice(0, 4)) {
            const distance = math_2d.get_distance(vehicle.world_coords, target.world_coords);
            if (distance > 2200) {
                continue;
            }

            let penetration = 0;
            const turrets = getattr(target.ai, "turrets", []);
            if (turrets.length > 0) {
                try {
                    penetration = target.ai.get_primary_gun_penetration(distance);
                } catch (err) {
                    if (is_lookup_error(err)) {
                        penetration = 0;
                    } else {
                        throw err;
                    }
                }
            }

            // high threat if they can hurt us or are dangerously close
            if (penetration >= (front_armor * 0.5) || distance < 900) {
                threat_score += (distance < 700) ? 28 : 18;
            } else if (penetration > 0) {
                threat_score += 10;
            } else if (distance < 1100) {
                threat_score += 6;
            }
        }

        if (threat_score < 25) {
            return false;
        }

        // morale check - low morale makes retreat much more likely
        let flee_modifier = 0;
        if (this.owner.ai.morale_check() === false) {
            flee_modifier = 25;
        } else if (this.owner.ai.morale < 60) {
            flee_modifier = 15;
        }

        const effective_threat = (threat_score + flee_modifier);

        // final gate: only retreat on clearly high threat for this vulnerable vehicle
        if (effective_threat < 40) {
            return false;
        }

        // --- issue retreat order toward spawn with +/- 400 randomness ---
        const spawn_location = this.owner.ai.squad.faction_tactical.spawn_location;
        if (spawn_location === null) {
            return false;
        }

        const retreat_coords = math_2d.randomize_coordinates(spawn_location, 400);

        const vehicle_order = new VehicleOrder();
        vehicle_order.order_drive_to_coords = true;
        vehicle_order.world_coords = retreat_coords;
        // keep the crew in the vehicle on arrival (we are retreating to safety, not dropping off)
        vehicle_order.exit_vehicle_when_finished = false;
        vehicle_order.is_retreat = true;

        crew["vehicle_order"] = vehicle_order;

        this.owner.ai.speak("Driver, fall back!");
        this.owner.ai.add_journal_entry(`Retreating ${vehicle.name} due to threat (score ${Math.trunc(effective_threat)})`);

        // cancel any active indirect fire missions so we stop trying to close for positioning
        for (const role of vehicle.ai.vehicle_crew) {
            if (role.role_occupied) {
                const vcrew_mem = mapping_get(role.human.ai.memory, "task_vehicle_crew", {});
                if (HAS_OWN.call(vcrew_mem, "fire_missions")) {
                    vcrew_mem["fire_missions"] = [];
                }
            }
        }

        // slow commander re-evaluation while we are moving out
        crew["think_interval"] = random.uniform(6.0, 12.0);

        return true;
    }

}
