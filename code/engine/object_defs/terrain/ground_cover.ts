/**
 * ground_cover object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("ground_cover")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["terrain_light_sand"], AINone);
    z.name = "ground cover";
    z.is_ground_texture = true;
    z.rotation_angle = 0;
    z.no_update = true;
    return z;
});
