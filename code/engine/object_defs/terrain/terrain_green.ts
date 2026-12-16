/**
 * terrain_green object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("terrain_green")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["terrain_green"], AINone);
    z.name = "terrain_green";
    z.is_ground_texture = true;
    z.rotation_angle = 0;
    z.default_scale = 1;
    z.no_update = true;
    return z;
});
