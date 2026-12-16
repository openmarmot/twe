/**
 * coffee_tin object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIContainer } from "../../../ai/ai_container.js";
import * as world_builder from "../../world_builder.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("coffee_tin")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["coffee_tin"], AIContainer);
    z.is_container = true;
    z.volume = 1;
    z.name = "coffee_tin";
    z.description = "A tin of coffee";
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    let contents = "coffee_beans";
    if (random.randint(0, 1) == 1) {
        contents = "ground_coffee";
    }
    world_builder.fill_container(world, z, contents);
    return z;
});
