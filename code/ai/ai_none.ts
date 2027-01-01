/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : default ai class for objects that don't use AI
 */

import * as world_builder from "../engine/world_builder.js";

export class AINone {
    owner: any;

    constructor(owner: any) {
        this.owner = owner;
    }

    update(): void {
    }

    handle_event(event: string, event_data: any): void {
        // Earthworks absorb or pass shots in swept collision. A dirt puff
        // marks the strike. Other events stay unused.
        if (event === "collision" && event_data && event_data.is_projectile) {
            if (this.owner.world) {
                world_builder.spawn_object(
                    this.owner.world, event_data.world_coords, "dirt", true
                );
            }
        }
    }
}
