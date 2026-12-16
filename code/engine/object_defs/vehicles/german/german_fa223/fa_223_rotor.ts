/**
 * 
 * fa_223_rotor object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../../../../engine/world_object.js";
import { AIRotor } from "../../../../../ai/ai_rotor.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("fa_223_rotor")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["fa_223_drache_rotor", "fa_223_drache_rotor"], AIRotor);
    z.name = "FA 223 Drache Rotor";
    z.is_rotor = true;
    return z;
});
