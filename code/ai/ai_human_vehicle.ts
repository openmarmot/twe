/**
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * notes : the ai_human code for decisions when in vehicles
 */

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

// Gunner actions that must not be interrupted by commander think.
// Compared by object identity: VehicleCrewAction members are singletons.
const GUNNER_BUSY_ACTIONS = [
    VehicleCrewAction.RELOADING_PRIMARY,
    VehicleCrewAction.RELOADING_COAX,
    VehicleCrewAction.CLEARING_JAM,
    VehicleCrewAction.TURRET_JAMMED,
    VehicleCrewAction.ENGAGING,
    VehicleCrewAction.WAITING_FOR_ROTATE,
    VehicleCrewAction.WAITING_FOR_CLOSE_DISTANCE,
    VehicleCrewAction.WAITING_FOR_BETTER_ANGLE,
    VehicleCrewAction.WAITING_FOR_ROTATE_FIRE_MISSION,
    VehicleCrewAction.WAITING_FOR_POSITION_FIRE_MISSION,
];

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
        let important_hit: any;
        let role: any;
        let vehicle: any;
        let crew_role: any;

        const crew = this.owner.ai.memory["task_vehicle_crew"];
        hits = crew["vehicle_hits"];
        // vehicle_hits is a list. An empty list is falsy, same as a missing value.
        if (hits == null || hits.length === 0) {
            return;
        }
        const hit_priority = (hit: any): number => {
            if (hit.hit_compartment === "Wheel") {
                return 0;
            }
            if (hit.penetrated) {
                return 3;
            }
            // null shooter must not be dereferenced
            if (hit.projectile_shooter && hit.projectile_shooter.is_turret) {
                return 2;
            }
            return 1;
        };
        // First hit wins when priorities tie.
        important_hit = hits[0];
        let best_priority = hit_priority(important_hit);
        for (let i = 1; i < hits.length; i++) {
            const priority = hit_priority(hits[i]);
            if (priority > best_priority) {
                important_hit = hits[i];
                best_priority = priority;
            }
        }
        // we can now clear the list
        crew["vehicle_hits"] = [];
        role = crew["vehicle_role"];
        vehicle = role.vehicle;
        if (important_hit.penetrated) {
            this.owner.ai.add_journal_entry(`Vehicle ${vehicle.name} penetrated!`);
            this.owner.ai.morale = Math.max(0, (this.owner.ai.morale - random.randint(30, 50)));
            // basically we don't want wheel hits causing bail outs as they aren't penetrating the structure of the vehicle
            // morale_check() rolls random; the compartment checks run only after a failed roll
            if (this.owner.ai.morale_check() === false && important_hit.hit_compartment !== "Wheel" && !important_hit.hit_compartment.startsWith("Turret")) {
                this.owner.ai.speak("The vehicle is hit! Bail out!!");
                this.owner.ai.add_journal_entry(`Bailing out of ${vehicle.name} due to morale failure`);
                if (role.is_driver || role.is_gunner || role.is_commander) {
                    for (crew_role of vehicle.ai.vehicle_crew) {
                        if (crew_role.role_occupied && crew_role.human !== this.owner) {
                            crew_role.human.ai.speak("Crew member bailed due to morale failure!");
                            crew_role.human.ai.add_journal_entry(`Bailing out of ${vehicle.name} due to crew morale failure`);
                            crew_role.human.ai.switch_task_exit_vehicle();
                        }
                    }
                }
                this.owner.ai.switch_task_exit_vehicle();
                return;
            }
            if (role.is_gunner) {
                if (important_hit.projectile_shooter) {
                    if (important_hit.projectile_shooter.is_turret) {
                        crew["target"] = important_hit.projectile_shooter.ai.vehicle;
                    } else {
                        crew["target"] = important_hit.projectile_shooter;
                    }
                    return;
                }
            }
            if (role.is_passenger) {
                // i feel that passengers should probably bail if there is a penetration
                // really no reason for them to do anything else
                this.owner.ai.speak("The vehicle is hit! Bail out!!");
                this.owner.ai.add_journal_entry(`Bailing out of penetrated ${vehicle.name}`);
                this.owner.ai.switch_task_exit_vehicle();
                return;
            }
        // not a penetration, so less of a reaction
        } else {
            this.owner.ai.add_journal_entry(`Vehicle ${vehicle.name} hit (no penetration)`);
            if (role.is_gunner) {
                if (important_hit.projectile_shooter) {
                    if (important_hit.projectile_shooter.is_turret) {
                        crew["target"] = important_hit.projectile_shooter.ai.vehicle;
                        return;
                    }
                    // only engage humans if we aren't doing anything else
                    if (crew["target"] === null) {
                        crew["target"] = important_hit.projectile_shooter;
                        return;
                    }
                }
            }
            if (role.is_driver) {
                this.role_driver.react_to_hit();
            }
        }
    }
    // maybe add some morale damage?
    // ---------------------------------------------------------------------------
    think_vehicle_role_passenger() {
        // think.. as a passenger
        let vehicle: any;

        const crew = this.owner.ai.memory["task_vehicle_crew"];
        vehicle = crew["vehicle_role"].vehicle;
        // human_targets and vehicle_targets are lists. Empty lists are falsy.
        // vehicle_targets is read only when human_targets is empty.
        const human_targets = this.owner.ai.human_targets;
        let has_targets = human_targets != null && human_targets.length > 0;
        if (!has_targets) {
            const vehicle_targets = this.owner.ai.vehicle_targets;
            has_targets = vehicle_targets != null && vehicle_targets.length > 0;
        }
        if (has_targets) {
            if (vehicle.ai.current_speed < 20) {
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
        const crew = this.owner.ai.memory["task_vehicle_crew"];
        vehicle_role = crew["vehicle_role"];
        vehicle = vehicle_role.vehicle;
        radio = vehicle.ai.radio;
        if (radio === null) {
            // should we try to do something else?
            return;
        }
        // gunner also uses this, do not want to over write
        if (vehicle_role.is_gunner === false) {
            crew["current_action"] = "Beep boop. operating the radio";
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
        // dict.get: a missing key returns the default. A stored null/false/0/"" does not.
        const memory = this.owner.ai.memory;
        if (Object.prototype.hasOwnProperty.call(memory, "task_vehicle_crew")) {
            vcrew = memory["task_vehicle_crew"];
        } else {
            vcrew = {};
        }
        if (Object.prototype.hasOwnProperty.call(vcrew, "vehicle_role")) {
            role = vcrew["vehicle_role"];
        } else {
            role = null;
        }
        // role === null must not read role.human or role.role_occupied
        if (role === null || role.human !== this.owner || !role.role_occupied) {
            if (role !== null && role.human === this.owner) {
                role.human = null;
            }
            if (role !== null) {
                role.role_occupied = false;
            }
            delete memory["task_vehicle_crew"];
            this.owner.ai.switch_task_think();
            return;
        }
        vehicle = role.vehicle;
        if (vehicle.ai.vehicle_disabled) {
            this.owner.ai.switch_task_exit_vehicle();
            return;
        }
        if (this.owner.is_player) {
            this.update_task_vehicle_crew_player();
            return;
        }
        last_think_time = memory["task_vehicle_crew"]["last_think_time"];
        think_interval = memory["task_vehicle_crew"]["think_interval"];
        // --- think ----
        if ((this.owner.world.world_seconds - last_think_time) > think_interval) {
            // reset time
            memory["task_vehicle_crew"]["last_think_time"] = this.owner.world.world_seconds;
            // universal check for empty priority spots
            if (role.is_driver === false && role.is_gunner === false) {
                // check if there are any empty roles
                for (available_role of vehicle.ai.vehicle_crew) {
                    if (available_role.role_occupied === false) {
                        if (available_role.is_driver || available_role.is_gunner) {
                            this.owner.ai.switch_task_vehicle_crew(vehicle, null);
                            return;
                        }
                    }
                }
            }
            // universal respond to vehicle being hit
            // this probably needs to be kept seperate from the role thinks as there is role overlap
            if (memory["task_vehicle_crew"]["vehicle_hits"].length > 0) {
                this.think_vehicle_hit();
            }
            // self.owner.ai.in_vehicle() has to be checked for every role as we need to catch
            // when we've decided to exit the vehicle, otherwise we could overwrite the 'task_exit_vehicle'
            // current_task
            // note that roles can have multiple functions now
            // set think intervals - faster rates take precedence when roles overlap
            if (role.is_driver) {
                // driver needs a fast refresh for smooth vehicle controls
                memory["task_vehicle_crew"]["think_interval"] = random.uniform(0.1, 0.2);
                if (this.owner.ai.in_vehicle()) {
                    this.role_driver.think();
                }
            }
            if (role.is_gunner) {
                memory["task_vehicle_crew"]["think_interval"] = random.uniform(0.1, 0.3);
                if (this.owner.ai.in_vehicle()) {
                    this.role_gunner.think();
                }
            }
            if (role.is_radio_operator) {
                memory["task_vehicle_crew"]["think_interval"] = random.uniform(0.3, 0.7);
                if (this.owner.ai.in_vehicle()) {
                    this.think_vehicle_role_radio_operator();
                }
            }
            if (role.is_commander) {
                // commander does a lot of heavy thinking. should not trigger very often
                // set interval but gunner's faster rate will win if both roles active
                if (this.owner.ai.in_vehicle()) {
                    // on some vehicles commanders are also gunners (T-34-76, etc).
                    // never let commander think interrupt active gunner work, and never
                    // overwrite the gunner think_interval (commander used to force 15-25s).
                    if (role.is_gunner) {
                        current_action = memory["task_vehicle_crew"]["current_action"];
                        is_gunner_busy = GUNNER_BUSY_ACTIONS.includes(current_action);
                        if (is_gunner_busy) {
                            this.role_commander.think_vehicle_position(vehicle);
                        } else {
                            this.role_commander.think();
                        }
                        // keep gunner cadence
                        memory["task_vehicle_crew"]["think_interval"] = random.uniform(0.1, 0.3);
                    } else {
                        this.role_commander.think();
                    }
                }
            }
            // the squad lead has some stuff to do independent of their vehicle role
            // civilians are assigned squad_leader at spawn but never get
            // task_squad_leader memory / tactical orders
            // in_vehicle() and is_civilian are read only after the earlier checks pass
            if (this.owner === this.owner.ai.squad.squad_leader && this.owner.ai.in_vehicle() && !this.owner.ai.is_civilian) {
                // a field commander keeps assigning objectives from the vehicle.
                // everyone else turns a tactical order into a drive order.
                if (this.owner.ai.is_field_commander) {
                    this.owner.ai.command_ai.maybe_think();
                } else if (memory["task_vehicle_crew"]["vehicle_order"] === null) {
                    this.owner.ai.squad_leader_ai.review_orders();
                }
            }
        // some roles will want to do something every update cycle
        } else if (this.owner.ai.in_vehicle()) {
            if (role.is_gunner) {
                this.role_gunner.action();
            }
            if (role.is_driver) {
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

        let crew = this.owner.ai.memory["task_vehicle_crew"];
        vehicle = crew["vehicle_role"].vehicle;
        role = crew["vehicle_role"];
        if (role.is_gunner) {
            // handle vehicle turret gun reloads for the player
            turret = role.turret;
            crew = this.owner.ai.memory["task_vehicle_crew"];
            if (crew["current_action"] === VehicleCrewAction.RELOADING_PRIMARY) {
                if ((this.owner.world.world_seconds - crew["reload_start_time"]) > turret.ai.primary_weapon_reload_speed) {
                    if (Object.prototype.hasOwnProperty.call(crew, "reload_magazine")) {
                        magazine = crew["reload_magazine"];
                    } else {
                        magazine = null;
                    }
                    this.owner.ai.reload_weapon(turret.ai.primary_weapon, vehicle, magazine);
                    crew = this.owner.ai.memory["task_vehicle_crew"];
                    crew["reload_magazine"] = null;
                    crew["current_action"] = VehicleCrewAction.NONE;
                } else {
                    return;
                }
            }
            crew = this.owner.ai.memory["task_vehicle_crew"];
            if (crew["current_action"] === VehicleCrewAction.RELOADING_COAX) {
                if ((this.owner.world.world_seconds - crew["reload_start_time"]) > turret.ai.coaxial_weapon_reload_speed) {
                    if (Object.prototype.hasOwnProperty.call(crew, "reload_magazine")) {
                        magazine = crew["reload_magazine"];
                    } else {
                        magazine = null;
                    }
                    this.owner.ai.reload_weapon(turret.ai.coaxial_weapon, vehicle, magazine);
                    crew = this.owner.ai.memory["task_vehicle_crew"];
                    crew["reload_magazine"] = null;
                    crew["current_action"] = VehicleCrewAction.NONE;
                } else {
                    return;
                }
            }
            // this action is set by world. triggered by hitting 'w'
            crew = this.owner.ai.memory["task_vehicle_crew"];
            if (crew["current_action"] === VehicleCrewAction.ROTATING_TURRET) {
                if (this.role_gunner.rotate_turret(turret, crew["calculated_turret_angle"])) {
                    // rotation achieved. we can remove this action
                    this.owner.ai.memory["task_vehicle_crew"]["current_action"] = VehicleCrewAction.NONE;
                }
            }
        }
    }
}
