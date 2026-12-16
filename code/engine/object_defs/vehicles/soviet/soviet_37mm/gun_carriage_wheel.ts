/**
 * 
 * gun_carriage_wheel object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../../../../engine/world_object.js";
import { AIWheel } from "../../../../../ai/ai_wheel.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("gun_carriage_wheel")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["volkswagen_wheel"], AIWheel);
    z.name = "Gun Carriage Wheel";
    z.ai.compatible_vehicles = ["soviet_37mm_m1939_61k_aa_gun_carriage"];
    return z;
});
