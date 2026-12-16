/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 */

//import built in modules

//import custom packages
import * as math_2d from "../engine/math_2d.js";

export class AIMapPointer {
    owner: any;
    target_coords: any;

    constructor(owner: any) {
        this.owner = owner;
        this.target_coords = null;
    }

    //---------------------------------------------------------------------------
    update(): void {
        //  overrides base update

        this.owner.rotation_angle = math_2d.get_rotation(this.owner.world.player.world_coords, this.target_coords);
        this.owner.heading = math_2d.get_heading_vector(this.owner.world.player.world_coords, this.target_coords);
        this.owner.world_coords = math_2d.moveAlongVector(125, this.owner.world.player.world_coords, this.owner.heading, 1);
        this.owner.reset_image = true;
    }

    //---------------------------------------------------------------------------
}
