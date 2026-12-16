/**
 * crate_random_consumables object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import * as world_builder from "../../world_builder.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("crate_random_consumables")(function create(world: any, world_coords: any): any {
    const z: any = world_builder.spawn_object(world, world_coords, "crate", false);
    z.add_inventory(
        world_builder.spawn_object(world, world_coords, random.choice(world_builder.list_consumables), false)
    );
    z.add_inventory(
        world_builder.spawn_object(world, world_coords, random.choice(world_builder.list_consumables), false)
    );
    z.add_inventory(
        world_builder.spawn_object(world, world_coords, random.choice(world_builder.list_consumables), false)
    );
    z.add_inventory(
        world_builder.spawn_object(world, world_coords, random.choice(world_builder.list_consumables), false)
    );
    z.add_inventory(
        world_builder.spawn_object(world, world_coords, random.choice(world_builder.list_consumables), false)
    );
    z.add_inventory(
        world_builder.spawn_object(world, world_coords, random.choice(world_builder.list_consumables), false)
    );
    z.add_inventory(
        world_builder.spawn_object(world, world_coords, random.choice(world_builder.list_consumables), false)
    );
    z.add_inventory(
        world_builder.spawn_object(world, world_coords, random.choice(world_builder.list_consumables), false)
    );
    return z;
});
