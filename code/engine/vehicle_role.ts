/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : describes a vehicle role
 */

export class VehicleRole {

    role_name: any;
    is_driver: boolean;
    is_gunner: boolean;
    is_assistant_gunner: boolean;
    is_radio_operator: boolean;
    is_commander: boolean;
    is_passenger: boolean;
    vehicle: any;
    turret: any;
    radio: any;
    role_occupied: boolean;
    human: any;
    seat_visible: boolean;
    seat_rotates_with_turret: boolean;
    seat_rotation: number;
    seat_offset: number[];

    constructor(role_name: any, vehicle: any) {

        this.role_name = role_name;

        // - clarify what the role can do -
        // these align with specific code in ai_human
        this.is_driver = false;
        this.is_gunner = false;
        this.is_assistant_gunner = false;
        this.is_radio_operator = false;
        this.is_commander = false;
        this.is_passenger = false;

        // object references
        this.vehicle = vehicle;
        this.turret = null;
        this.radio = null;

        // who is in this roles
        this.role_occupied = false;
        this.human = null;

        // seat information
        this.seat_visible = false;
        // if true, seat_offset and seat_rotation are relative to the turret (role.turret) instead of vehicle
        this.seat_rotates_with_turret = false;
        // rotation relative to the vehicle (or turret if seat_rotates_with_turret)
        this.seat_rotation = 0;
        // offset relative to the vehicle (or turret if seat_rotates_with_turret)
        this.seat_offset = [0, 0];
    }
}
