/**
 *
 * german_luftwaffe_fallschirmjager_stg44 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * StG 44. Issued to some Fallschirmjäger and Hermann Göring
 * panzergrenadier units in 1945. The Kar98k stayed the majority rifle.
 */

import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_luftwaffe_fallschirmjager_stg44")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_luftwaffe_fallschirmjager", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    world_builder.add_standard_loadout(z, world, "stg44");
    return z;
});
