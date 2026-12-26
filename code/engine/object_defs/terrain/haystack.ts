/**
 * haystack object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("haystack")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["haystack"], AINone);
    z.name = "haystack";
    z.description = "A weathered straw haystack";
    z.weight = 220;
    z.rotation_angle = Number(random.randint(0, 359));
    z.no_update = true;
    z.collision = true;
    z.collision_radius = 40;
    return z;
});
