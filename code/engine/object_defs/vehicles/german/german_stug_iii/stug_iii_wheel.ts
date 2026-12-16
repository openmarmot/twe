/**
 * 
 * stug_iii_wheel object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../../../../engine/world_object.js";
import { AIWheel } from "../../../../../ai/ai_wheel.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("stug_iii_wheel")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["volkswagen_wheel"], AIWheel);
    z.name = "StuG III Wheel";
    z.ai.compatible_vehicles = ["german_stug_iii_ausf_g", "german_stug_iii_ausf_g_camo1"];
    z.ai.armor = [10, 0, 0];
    return z;
});
