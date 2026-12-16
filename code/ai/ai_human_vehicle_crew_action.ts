/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : vehicle crew action enum
 */

export class VehicleCrewAction {
    static NONE = new VehicleCrewAction("NONE", "none");
    static DRIVING = new VehicleCrewAction("DRIVING", "driving");
    static ROTATING = new VehicleCrewAction("ROTATING", "rotating");
    static ROTATING_TURRET = new VehicleCrewAction("ROTATING_TURRET", "rotating turret");
    static IDLE = new VehicleCrewAction("IDLE", "idle");
    static WAITING = new VehicleCrewAction("WAITING", "waiting");
    static WAITING_FOR_ROTATE = new VehicleCrewAction("WAITING_FOR_ROTATE", "Waiting for driver to rotate the vehicle");
    static WAITING_FOR_ROTATE_FIRE_MISSION = new VehicleCrewAction(
        "WAITING_FOR_ROTATE_FIRE_MISSION",
        "Waiting for driver to rotate the vehicle for fire mission"
    );
    static WAITING_FOR_POSITION_FIRE_MISSION = new VehicleCrewAction(
        "WAITING_FOR_POSITION_FIRE_MISSION",
        "Waiting for driver to get in position for fire mission"
    );
    static WAITING_FOR_CLOSE_DISTANCE = new VehicleCrewAction("WAITING_FOR_CLOSE_DISTANCE", "Waiting for driver to close distance");
    static WAITING_FOR_BETTER_ANGLE = new VehicleCrewAction("WAITING_FOR_BETTER_ANGLE", "Waiting for driver to get a better firing angle");
    static ENGAGING = new VehicleCrewAction("ENGAGING", "Engaging");
    static RELOADING_PRIMARY = new VehicleCrewAction("RELOADING_PRIMARY", "reloading primary weapon");
    static RELOADING_COAX = new VehicleCrewAction("RELOADING_COAX", "reloading coax gun");
    static OUT_OF_AMMO = new VehicleCrewAction("OUT_OF_AMMO", "Out of Ammo");
    static TURRET_JAMMED = new VehicleCrewAction("TURRET_JAMMED", "Turret Jammed");
    static WEAPONS_DAMAGED = new VehicleCrewAction("WEAPONS_DAMAGED", "Weapons Damaged");
    static CLEARING_JAM = new VehicleCrewAction("CLEARING_JAM", "Clearing weapon jam");
    static SCANNING = new VehicleCrewAction("SCANNING", "Scanning for targets");
    static MONITORING = new VehicleCrewAction("MONITORING", "Monitoring the situation");
    static WAITING_FOR_PASSENGERS = new VehicleCrewAction("WAITING_FOR_PASSENGERS", "waiting for passengers");
    static WAITING_AT_DESTINATION = new VehicleCrewAction("WAITING_AT_DESTINATION", "Waiting at destination");
    static OPERATING_RADIO = new VehicleCrewAction("OPERATING_RADIO", "Beep boop. operating the radio");

    name: string;
    value: string;

    constructor(name: string, value: string) {
        this.name = name;
        this.value = value;
    }

    toString(): string {
        return "VehicleCrewAction." + this.name;
    }
}
