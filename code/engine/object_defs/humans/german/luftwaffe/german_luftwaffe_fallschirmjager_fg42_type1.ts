/**
 *
 * german_luftwaffe_fallschirmjager_fg42_type1 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Early FG 42. Still in veteran Fallschirmjäger hands in 1944.
 * About 2,000 were made before the type 2.
 */

import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_luftwaffe_fallschirmjager_fg42_type1")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_luftwaffe_fallschirmjager", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    world_builder.add_standard_loadout(z, world, "fg42-type1");
    return z;
});
