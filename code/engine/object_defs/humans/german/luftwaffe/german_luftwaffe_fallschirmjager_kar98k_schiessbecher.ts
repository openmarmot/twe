/**
 *
 * german_luftwaffe_fallschirmjager_kar98k_schiessbecher object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Rifle-grenade Kar98k. Fallschirmjäger kept the Schiessbecher in the gruppe.
 */

import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_luftwaffe_fallschirmjager_kar98k_schiessbecher")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_luftwaffe_fallschirmjager", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    world_builder.add_standard_loadout(z, world, "kar98k_schiessbecher");
    return z;
});
