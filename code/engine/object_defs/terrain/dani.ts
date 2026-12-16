/**
 * dani object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIDani } from "../../../ai/ai_dani.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("dani")(function create(world: any, world_coords: any): any {
    void world_coords;
    // dani cat. wow!
    const z: any = new WorldObject(world, ["dani"], AIDani);
    z.name = "Dani";
    z.ai.speed = 40;
    z.collision_radius = 15;
    z.is_large_human_pickup = true;
    z.large_pickup_offset = [-3, 12];
    return z;
});
