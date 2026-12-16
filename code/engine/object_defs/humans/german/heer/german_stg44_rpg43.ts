/**
 *
 * german_stg44_rpg43 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_stg44_rpg43")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_soldier", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    world_builder.add_standard_loadout(z, world, "stg44");
    z.add_inventory(world_builder.spawn_object(world, world_coords, "rpg43", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "rpg43", false));
    return z;
});
