/**
 *
 * german_luftwaffe_fallschirmjager_mp40 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Squad leader's weapon in gruppen that did not receive an FG 42.
 */

import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_luftwaffe_fallschirmjager_mp40")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_luftwaffe_fallschirmjager", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    world_builder.add_standard_loadout(z, world, "mp40");
    return z;
});
