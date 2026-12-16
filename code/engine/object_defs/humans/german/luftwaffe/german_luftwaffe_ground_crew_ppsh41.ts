/**
 *
 * german_luftwaffe_ground_crew_ppsh41 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Captured PPSh-41. Common in Eastern Front alarm units that
 * armed themselves from the battlefield.
 */

import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_luftwaffe_ground_crew_ppsh41")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_luftwaffe_ground_crew", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    world_builder.add_standard_loadout(z, world, "ppsh41");
    return z;
});
