/**
 * blue_coffee_cup object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIContainer } from "../../../ai/ai_container.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("blue_coffee_cup")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["blue_coffee_cup"], AIContainer);
    z.is_container = true;
    z.volume = 0.3;
    z.name = "blue_coffee_cup";
    z.description = "A blue coffee cup";
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
