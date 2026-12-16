/**
 * 
 * rso_wheel object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../../../../engine/world_object.js";
import { AIWheel } from "../../../../../ai/ai_wheel.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("rso_wheel")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["volkswagen_wheel"], AIWheel);
    z.name = "RSO Wheel";
    z.ai.compatible_vehicles = ["german_rso_pak", "german_rso"];
    z.ai.armor = [5, 0, 0];
    return z;
});
