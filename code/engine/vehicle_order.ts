/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : VehicleOrder is a simplified task for a vehicle driver
 * it is set on vehicle entry, and wiped on vehicle exit
 */

export class VehicleOrder {

    order_drive_to_coords: boolean;
    order_tow_object: boolean;
    order_close_with_enemy: boolean;
    exit_vehicle_when_finished: boolean;
    world_coords: any;
    target_object: any;
    is_retreat: boolean;

    constructor() {

        // - order type : should be exactly one of these -
        this.order_drive_to_coords = false;
        this.order_tow_object = false;
        this.order_close_with_enemy = false; // drive closer to a enemy

        // additional details
        this.exit_vehicle_when_finished = false;
        this.world_coords = null; // [0,0]
        this.target_object = null; // a world_object
        // commander self-preservation retreat - must not be overwritten by
        // gunner close-with / fire-mission positioning
        this.is_retreat = false;
    }
}
