/**
 * 
 * 251_wheel object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../../../../engine/world_object.js";
import { AIWheel } from "../../../../../ai/ai_wheel.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("251_wheel")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["volkswagen_wheel"], AIWheel);
    z.name = "251 Wheel";
    z.ai.compatible_vehicles = ["german_sd_kfz_251", "german_sd_kfz_251/1", "german_sd_kfz_251/2", "german_sd_kfz_251/9", "german_sd_kfz_251/9_late", "german_sd_kfz_251/21", "german_sd_kfz_251/21_15", "german_sd_kfz_251/22", "german_sd_kfz_251/23", "german_sd_kfz_222", "german_sd_kfz_222_camo", "german_sd_kfz_234_base", "german_sd_kfz_234/1", "german_sd_kfz_234/2"];
    z.ai.armor = [5, 0, 0];
    return z;
});
