/**
 * repo : https://github.com/openmarmot/twe
 * notes :
 */

import * as world_builder from "../engine/world_builder.js";

export class AICoffeeGrinder {
    owner: any;

    constructor(owner: any) {
        this.owner = owner;
    }

    // ---------------------------------------------------------------------------
    grind(obj_to_grind: any): any {
        // takes obj_to_grind as input, returns the resulting object
        let z = null;

        if (obj_to_grind.name === "coffee_beans") {
            z = world_builder.spawn_object(this.owner.world, [0, 0], "ground_coffee", false);
            z.volume = obj_to_grind.volume;
            z.weight = obj_to_grind.weight;
        } else {
            console.log("Warn - attempting to grind unhandled material: ", obj_to_grind.name);
        }

        return z;
    }

    // ---------------------------------------------------------------------------
    update(): void {
        // overrides base update
    }
}
