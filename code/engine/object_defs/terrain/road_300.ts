/**
 * road_300 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("road_300")(function create(world: any, world_coords: any): any {
    void world_coords;
    // a road segment
    const z: any = new WorldObject(world, ["road_300"], AINone);
    z.name = "road";
    z.weight = 1000;
    z.rotation_angle = 0;
    z.no_update = true;
    return z;
});
