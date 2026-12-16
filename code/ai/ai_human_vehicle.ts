/**
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * notes : the ai_human code for decisions when in vehicles
 */

import { py_bool, py_eq, py_get, py_in, py_iter, py_len, py_mapping_get, py_mapping_pop, py_max_key, py_set, py_str } from "../ts_compat/py_runtime.js";
import { copy, deepcopy } from "../ts_compat/copy.js";
import * as random from "../ts_compat/random.js";
import * as math_2d from "../engine/math_2d.js";
import * as log from "../engine/log.js";
import * as penetration_calculator from "../engine/penetration_calculator.js";
import { VehicleOrder } from "../engine/vehicle_order.js";
import { TacticalOrder } from "../engine/tactical_order.js";
import { AIHumanVehicleGunner } from "../ai/ai_human_vehicle_gunner.js";
import { AIHumanVehicleDriver } from "../ai/ai_human_vehicle_driver.js";
import { AIHumanVehicleCommander } from "../ai/ai_human_vehicle_commander.js";
import { VehicleCrewAction } from "../ai/ai_human_vehicle_crew_action.js";

export class AIHumanVehicle {
    owner: any;
    role_driver: any;
    role_gunner: any;
    role_commander: any;

    constructor(owner: any) {
        this.owner = owner;
        this.role_driver = new AIHumanVehicleDriver(this.owner);
        this.role_gunner = new AIHumanVehicleGunner(this.owner);
        this.role_commander = new AIHumanVehicleCommander(this.owner);
    }
    // ---------------------------------------------------------------------------
    think_vehicle_hit() {
        // vehicle occupant reacts to the vehicle being hit
        let hits: any;
        let hit_priority: any;
        let important_hit: any;
        let role: any;
        let vehicle: any;
        let crew_role: any;

        hits = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_hits");
        if (py_bool((!(py_bool(hits))))) {
            return;
        }
        hit_priority = (hit: any): any => {
            if (py_bool(py_eq(hit.hit_compartment, "Wheel"))) {
                return 0;
            }
            if (py_bool(hit.penetrated)) {
                return 3;
            }
            if (py_bool((((_t: any) => py_bool(_t) ? (hit.projectile_shooter.is_turret) : _t)(hit.projectile_shooter)))) {
                return 2;
            }
            return 1;
        };
        important_hit = py_max_key(hits, hit_priority);
        // we can now clear the list
        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_hits", []);
        role = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role");
        vehicle = role.vehicle;
        if (py_bool(important_hit.penetrated)) {
            this.owner.ai.add_journal_entry(`Vehicle ${py_str(vehicle.name)} penetrated!`);
            this.owner.ai.morale = Math.max(0, (this.owner.ai.morale - random.randint(30, 50)));
            // basically we don't want wheel hits causing bail outs as they aren't penetrating the structure of the vehicle
            if (py_bool((((_t: any) => py_bool(_t) ? ((!(py_bool(important_hit.hit_compartment.startsWith("Turret"))))) : _t)((((_t: any) => py_bool(_t) ? ((!(py_eq(important_hit.hit_compartment, "Wheel")))) : _t)((this.owner.ai.morale_check() === false))))))) {
                this.owner.ai.speak("The vehicle is hit! Bail out!!");
                this.owner.ai.add_journal_entry(`Bailing out of ${py_str(vehicle.name)} due to morale failure`);
                if (py_bool((((_t: any) => py_bool(_t) ? _t : (role.is_commander))((((_t: any) => py_bool(_t) ? _t : (role.is_gunner))(role.is_driver)))))) {
                    for (crew_role of py_iter(vehicle.ai.vehicle_crew)) {
                        if (py_bool((((_t: any) => py_bool(_t) ? ((!(py_eq(crew_role.human, this.owner)))) : _t)(crew_role.role_occupied)))) {
                            crew_role.human.ai.speak("Crew member bailed due to morale failure!");
                            crew_role.human.ai.add_journal_entry(`Bailing out of ${py_str(vehicle.name)} due to crew morale failure`);
                            crew_role.human.ai.switch_task_exit_vehicle();
                        }
                    }
                }
                this.owner.ai.switch_task_exit_vehicle();
                return;
            }
            if (py_bool(role.is_gunner)) {
                if (py_bool(important_hit.projectile_shooter)) {
                    if (py_bool(important_hit.projectile_shooter.is_turret)) {
                        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", important_hit.projectile_shooter.ai.vehicle);
                    } else {
                        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", important_hit.projectile_shooter);
                    }
                    return;
                }
            }
            if (py_bool(role.is_passenger)) {
                // i feel that passengers should probably bail if there is a penetration
                // really no reason for them to do anything else
                this.owner.ai.speak("The vehicle is hit! Bail out!!");
                this.owner.ai.add_journal_entry(`Bailing out of penetrated ${py_str(vehicle.name)}`);
                this.owner.ai.switch_task_exit_vehicle();
                return;
            }
        // not a penetration, so less of a reaction
        } else {
            this.owner.ai.add_journal_entry(`Vehicle ${py_str(vehicle.name)} hit (no penetration)`);
            if (py_bool(role.is_gunner)) {
                if (py_bool(important_hit.projectile_shooter)) {
                    if (py_bool(important_hit.projectile_shooter.is_turret)) {
                        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", important_hit.projectile_shooter.ai.vehicle);
                        return;
                    }
                    // only engage humans if we aren't doing anything else
                    if (py_bool((py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target") === null))) {
                        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "target", important_hit.projectile_shooter);
                        return;
                    }
                }
            }
            if (py_bool(role.is_driver)) {
                this.role_driver.react_to_hit();
            }
        }
    }
    // maybe add some morale damage?
    // ---------------------------------------------------------------------------
    think_vehicle_role_passenger() {
        // think.. as a passenger
        let vehicle: any;

        vehicle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
        if (py_bool((((_t: any) => py_bool(_t) ? _t : (this.owner.ai.vehicle_targets))(this.owner.ai.human_targets)))) {
            if (py_bool((vehicle.ai.current_speed < 20))) {
                this.owner.ai.switch_task_exit_vehicle();
            }
        }
    }
    // ---------------------------------------------------------------------------
    think_vehicle_role_radio_operator() {
        let vehicle_role: any;
        let vehicle: any;
        let radio: any;

        // note radio.ai.radio_operator set by switch_task_vehicle_crew
        // not a ton that we really need to do here atm
        // !! radio specific stuff should be handled under a ai_human role so that humans with
        // radios who are not in vehicles can also call it
        vehicle_role = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role");
        vehicle = vehicle_role.vehicle;
        radio = vehicle.ai.radio;
        if (py_bool((radio === null))) {
            // should we try to do something else?
            return;
        }
        // gunner also uses this, do not want to over write
        if (py_bool((vehicle_role.is_gunner === false))) {
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", "Beep boop. operating the radio");
        }
        this.owner.ai.radio_operator_ai.update();
    }
    // ---------------------------------------------------------------------------
    update_task_vehicle_crew() {
        // update task_vehicle_crew
        let vcrew: any;
        let role: any;
        let vehicle: any;
        let last_think_time: any;
        let think_interval: any;
        let available_role: any;
        let current_action: any;
        let is_gunner_busy: any;

        // this is for all crew
        vcrew = py_mapping_get(this.owner.ai.memory, "task_vehicle_crew", {});
        role = py_mapping_get(vcrew, "vehicle_role", null);
        if (py_bool((((_t: any) => py_bool(_t) ? _t : ((!(py_bool(role.role_occupied)))))((((_t: any) => py_bool(_t) ? _t : ((!(py_eq(role.human, this.owner)))))((role === null))))))) {
            if (py_bool((((_t: any) => py_bool(_t) ? (py_eq(role.human, this.owner)) : _t)((role !== null))))) {
                role.human = null;
            }
            if (py_bool((role !== null))) {
                role.role_occupied = false;
            }
            py_mapping_pop(this.owner.ai.memory, "task_vehicle_crew", null, true);
            this.owner.ai.switch_task_think();
            return;
        }
        vehicle = role.vehicle;
        if (py_bool(vehicle.ai.vehicle_disabled)) {
            this.owner.ai.switch_task_exit_vehicle();
            return;
        }
        if (py_bool(this.owner.is_player)) {
            this.update_task_vehicle_crew_player();
            return;
        }
        last_think_time = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "last_think_time");
        think_interval = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval");
        // --- think ----
        if (py_bool(((this.owner.world.world_seconds - last_think_time) > think_interval))) {
            // reset time
            py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "last_think_time", this.owner.world.world_seconds);
            // universal check for empty priority spots
            if (py_bool((((_t: any) => py_bool(_t) ? ((role.is_gunner === false)) : _t)((role.is_driver === false))))) {
                // check if there are any empty roles
                for (available_role of py_iter(vehicle.ai.vehicle_crew)) {
                    if (py_bool((available_role.role_occupied === false))) {
                        if (py_bool((((_t: any) => py_bool(_t) ? _t : (available_role.is_gunner))(available_role.is_driver)))) {
                            this.owner.ai.switch_task_vehicle_crew(vehicle, null);
                            return;
                        }
                    }
                }
            }
            // universal respond to vehicle being hit
            // this probably needs to be kept seperate from the role thinks as there is role overlap
            if (py_bool((py_len(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_hits")) > 0))) {
                this.think_vehicle_hit();
            }
            // self.owner.ai.in_vehicle() has to be checked for every role as we need to catch
            // when we've decided to exit the vehicle, otherwise we could overwrite the 'task_exit_vehicle'
            // current_task
            // note that roles can have multiple functions now
            // set think intervals - faster rates take precedence when roles overlap
            if (py_bool(role.is_driver)) {
                // driver needs a fast refresh for smooth vehicle controls
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(0.1, 0.2));
                if (py_bool(this.owner.ai.in_vehicle())) {
                    this.role_driver.think();
                }
            }
            if (py_bool(role.is_gunner)) {
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(0.1, 0.3));
                if (py_bool(this.owner.ai.in_vehicle())) {
                    this.role_gunner.think();
                }
            }
            if (py_bool(role.is_radio_operator)) {
                py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(0.3, 0.7));
                if (py_bool(this.owner.ai.in_vehicle())) {
                    this.think_vehicle_role_radio_operator();
                }
            }
            if (py_bool(role.is_commander)) {
                // commander does a lot of heavy thinking. should not trigger very often
                // set interval but gunner's faster rate will win if both roles active
                if (py_bool(this.owner.ai.in_vehicle())) {
                    // on some vehicles commanders are also gunners (T-34-76, etc).
                    // never let commander think interrupt active gunner work, and never
                    // overwrite the gunner think_interval (commander used to force 15-25s).
                    if (py_bool(role.is_gunner)) {
                        current_action = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action");
                        is_gunner_busy = py_in([VehicleCrewAction.RELOADING_PRIMARY, VehicleCrewAction.RELOADING_COAX, VehicleCrewAction.CLEARING_JAM, VehicleCrewAction.TURRET_JAMMED, VehicleCrewAction.ENGAGING, VehicleCrewAction.WAITING_FOR_ROTATE, VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE, VehicleCrewAction.WAITING_FOR_BETTER_ANGLE, VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION, VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION], current_action);
                        if (py_bool(is_gunner_busy)) {
                            this.role_commander.think_vehicle_position(vehicle);
                        } else {
                            this.role_commander.think();
                        }
                        // keep gunner cadence
                        py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "think_interval", random.uniform(0.1, 0.3));
                    } else {
                        this.role_commander.think();
                    }
                }
            }
            // the squad lead has some stuff to do independent of their vehicle role
            // civilians are assigned squad_leader at spawn but never get
            // task_squad_leader memory / tactical orders
            if (py_bool((((_t: any) => py_bool(_t) ? ((!(py_bool(this.owner.ai.is_civilian)))) : _t)((((_t: any) => py_bool(_t) ? (this.owner.ai.in_vehicle()) : _t)(py_eq(this.owner, this.owner.ai.squad.squad_leader))))))) {
                // a field commander keeps assigning objectives from the vehicle.
                // everyone else turns a tactical order into a drive order.
                if (py_bool(this.owner.ai.is_field_commander)) {
                    this.owner.ai.command_ai.maybe_think();
                } else if (py_bool((py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_order") === null))) {
                    this.owner.ai.squad_leader_ai.review_orders();
                }
            }
        // some roles will want to do something every update cycle
        } else if (py_bool(this.owner.ai.in_vehicle())) {
            if (py_bool(role.is_gunner)) {
                this.role_gunner.action();
            }
            if (py_bool(role.is_driver)) {
                this.role_driver.action();
            }
        }
    }
    // ---------------------------------------------------------------------------
    update_task_vehicle_crew_player() {
        let vehicle: any;
        let role: any;
        let turret: any;
        let magazine: any;

        vehicle = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role").vehicle;
        role = py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "vehicle_role");
        if (py_bool(role.is_gunner)) {
            // handle vehicle turret gun reloads for the player
            turret = role.turret;
            if (py_bool(py_eq(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action"), VehicleCrewAction.RELOADING_PRIMARY))) {
                if (py_bool(((this.owner.world.world_seconds - py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_start_time")) > turret.ai.primary_weapon_reload_speed))) {
                    magazine = py_mapping_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_magazine", null);
                    this.owner.ai.reload_weapon(turret.ai.primary_weapon, vehicle, magazine);
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_magazine", null);
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.NONE);
                } else {
                    return;
                }
            }
            if (py_bool(py_eq(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action"), VehicleCrewAction.RELOADING_COAX))) {
                if (py_bool(((this.owner.world.world_seconds - py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_start_time")) > turret.ai.coaxial_weapon_reload_speed))) {
                    magazine = py_mapping_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_magazine", null);
                    this.owner.ai.reload_weapon(turret.ai.coaxial_weapon, vehicle, magazine);
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "reload_magazine", null);
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.NONE);
                } else {
                    return;
                }
            }
            // this action is set by world. triggered by hitting 'w'
            if (py_bool(py_eq(py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action"), VehicleCrewAction.ROTATING_TURRET))) {
                if (py_bool(this.role_gunner.rotate_turret(turret, py_get(py_get(this.owner.ai.memory, "task_vehicle_crew"), "calculated_turret_angle")))) {
                    // rotation achieved. we can remove this action
                    py_set(py_get(this.owner.ai.memory, "task_vehicle_crew"), "current_action", VehicleCrewAction.NONE);
                }
            }
        }
    }
}
