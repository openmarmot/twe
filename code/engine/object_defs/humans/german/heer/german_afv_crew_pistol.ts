/**
 *
 * german_afv_crew_pistol object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_afv_crew_pistol")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_soldier", false);
    z.image_list = ["german_afv_crew", "german_afv_crew_prone", "german_afv_crew_dead"];
    z.ai.is_afv_trained = true;
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bandage", false));
    world_builder.add_random_pistol_to_inventory(z, world);
    return z;
});
