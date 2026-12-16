/**
 *
 * german_luftwaffe_ground_crew_kar98k_panzerfaust_100 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Panzerfaust 100. The common close-defense weapon for 1945
 * Luftwaffe alarm units.
 */

import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_luftwaffe_ground_crew_kar98k_panzerfaust_100")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_luftwaffe_ground_crew", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    world_builder.add_standard_loadout(z, world, "kar98k");
    z.add_inventory(world_builder.spawn_object(world, world_coords, "panzerfaust_100", false));
    return z;
});
