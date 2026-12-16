/**
 *
 * german_luftwaffe_ground_crew_mg34 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Flak batteries and Luftwaffe ground units usually had the MG 34
 * for local defense. The MG 42 went to the field army first.
 */

import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_luftwaffe_ground_crew_mg34")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_luftwaffe_ground_crew", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    world_builder.add_standard_loadout(z, world, "mg34");
    return z;
});
