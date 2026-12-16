/**
 * pickle_jar object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import * as world_builder from "../../world_builder.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("pickle_jar")(function create(world: any, world_coords: any): any {
    const z: any = world_builder.spawn_object(world, world_coords, "jar", false);
    z.name = "pickle jar";
    z.description = "A jar filled with pickles";
    z.minimum_visible_scale = 0.4;
    z.add_inventory(world_builder.spawn_object(world, world_coords, "pickle", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "pickle", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "pickle", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "pickle", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "pickle", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "pickle", false));
    return z;
});
