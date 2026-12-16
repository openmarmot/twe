/**
 * coffee_beans object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("coffee_beans")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["coffee_beans"], AINone);
    z.name = "coffee_beans";
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    z.no_update = true;
    return z;
});
