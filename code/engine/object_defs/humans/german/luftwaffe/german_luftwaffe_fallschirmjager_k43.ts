/**
 *
 * german_luftwaffe_fallschirmjager_k43 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Gewehr 43. Small numbers reached Fallschirmjäger marksmen and squad leaders.
 */

import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_luftwaffe_fallschirmjager_k43")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_luftwaffe_fallschirmjager", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    world_builder.add_standard_loadout(z, world, "k43");
    return z;
});
