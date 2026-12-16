/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : the ai_human code for decisions when in vehicles
 *
 * Binding constructor. The vehicle chunk ports the think loop in this
 * file. AIHuman only needs the instance at construction time and
 * dispatches task_vehicle_crew through update_task_vehicle_crew.
 * The constructor matches Python: three role objects, no random calls.
 * Crew decisions are not in this stub. Tests that need them replace
 * in_vehicle_ai after the human is built.
 */

import { AIHumanVehicleDriver } from "./ai_human_vehicle_driver.js";
import { AIHumanVehicleGunner } from "./ai_human_vehicle_gunner.js";
import { AIHumanVehicleCommander } from "./ai_human_vehicle_commander.js";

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

    update_task_vehicle_crew(): void {
    }
}
