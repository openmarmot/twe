/**
 *
 * civilian_shovel_man object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as world_builder from "../../../world_builder.js";
import { register_object } from "../../../object_registry.js";

// import custom packages
export const create = register_object("civilian_shovel_man")(function create(world: any, world_coords: any): any {
    let z: any;
    // a shovel enthusiast
    z = world_builder.spawn_object(world, world_coords, "civilian_man", false);
    z.name = "Mr. Shovel";
    z.add_inventory(world_builder.spawn_object(world, world_coords, "coffee_tin", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_folding_shovel", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_field_shovel", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bandage", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bandage", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables_common, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables_common, false));
    return z;
});
