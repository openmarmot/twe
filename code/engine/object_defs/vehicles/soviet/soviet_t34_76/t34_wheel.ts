/**
 * 
 * t34_wheel object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../../../../engine/world_object.js";
import { AIWheel } from "../../../../../ai/ai_wheel.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("t34_wheel")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["volkswagen_wheel"], AIWheel);
    z.name = "T34 Wheel";
    z.ai.compatible_vehicles = ["soviet_t34_85", "soviet_t34_76_model_1943", "german_t34_747r", "german_t34_747r_camo"];
    z.ai.armor = [10, 0, 0];
    return z;
});
