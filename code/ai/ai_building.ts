/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 */

//import built in modules

//import custom packages
import * as math_2d from "../engine/math_2d.js";
import * as random from "../ts_compat/random.js";
// Python reaches engine.world_builder with no import in this file. That name
// exists only after some other module has imported engine.world_builder.
// The port imports it so the collision spawn still calls spawn_object.
import * as world_builder from "../engine/world_builder.js";

export class AIBuilding {
    owner: any;
    show_interior: boolean;
    show_interior_distance: number;
    time_since_vis_update: number;
    vis_update_interval: number;

    constructor(owner: any) {
        this.owner = owner;
        this.show_interior = false;
        this.show_interior_distance = 500;

        this.time_since_vis_update = 6;
        this.vis_update_interval = random.uniform(1, 2);
    }

    //---------------------------------------------------------------------------
    update(): void {
        //  overrides base update

        const time_passed = this.owner.world.time_passed_seconds;
        this.time_since_vis_update += time_passed;

        if (this.time_since_vis_update > this.vis_update_interval) {
            this.time_since_vis_update = 0;
            // check distance to player
            const b = math_2d.get_distance(this.owner.world_coords, this.owner.world.player.world_coords);
            if (b < this.show_interior_distance) {
                // show the inside
                this.owner.image_index = 1;
                this.owner.reset_image = true;
                this.owner.render_level = 1;
            } else {
                // show the outside
                this.owner.image_index = 0;
                this.owner.reset_image = true;
                this.owner.render_level = 6;
            }
        }
    }

    //---------------------------------------------------------------------------
    event_collision(event_data: any): void {
        if (event_data.is_projectile) {
            world_builder.spawn_object(this.owner.world, event_data.world_coords, "dirt", true);
        } else if (event_data.is_grenade) {
            console.log("The mighty building laughs at your puny grenade");
        }
    }

    //---------------------------------------------------------------------------
    handle_event(EVENT: string, event_data: any): void {
        //  overrides base handle_event
        // EVENT - text describing event
        // event_data - most likely a world_object but could be anything

        if (EVENT === "add_inventory") {
            // pass
        } else if (EVENT === "collision") {
            this.event_collision(event_data);
        } else {
            console.log("Error: " + this.owner.name + " cannot handle event " + EVENT);
        }
    }
}
