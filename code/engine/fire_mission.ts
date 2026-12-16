/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : FireMission is a set of instructions for indirect fire on a area
 */

import { copy } from "../ts_compat/copy.js";

export class FireMission {
    world_coords: any;
    target_obj: any;
    rounds_requested: number;
    rounds_fired: number;
    expiration_time: any;

    constructor(world_coords: any, expiration_time: any, target_obj: any) {
        // coordinates of the strike (snapshot - do not share caller's list)
        this.world_coords = copy(world_coords);

        // reference to target object for mission tracking
        this.target_obj = target_obj;

        this.rounds_requested = 10;
        this.rounds_fired = 0;

        // world.world_seconds time when strike request expires
        this.expiration_time = expiration_time;
    }
}
