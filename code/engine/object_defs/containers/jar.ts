/**
 * jar object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIContainer } from "../../../ai/ai_container.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("jar")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["jar"], AIContainer);
    z.is_container = true;
    z.volume = 1;
    z.name = "jar";
    z.description = "A glass jar";
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
