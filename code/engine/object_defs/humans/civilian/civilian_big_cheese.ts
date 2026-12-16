/**
 *
 * civilian_big_cheese object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as world_builder from "../../../world_builder.js";
import { register_object } from "../../../object_registry.js";

// import custom packages
export const create = register_object("civilian_big_cheese")(function create(world: any, world_coords: any): any {
    let z: any;
    // big cheese!
    z = world_builder.spawn_object(world, world_coords, "civilian_man", false);
    z.name = "big cheese";
    z.add_inventory(world_builder.spawn_object(world, world_coords, "adler-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "adler-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "adler-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "adler-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "adler-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "adler-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "adler-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "adler-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "adler-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "camembert-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "camembert-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "camembert-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "camembert-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "camembert-cheese", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bandage", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bandage", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_drum_magazine", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "panzerfaust_60", false));
    return z;
});
