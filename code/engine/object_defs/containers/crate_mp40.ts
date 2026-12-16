/**
 * crate_mp40 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIContainer } from "../../../ai/ai_container.js";
import * as world_builder from "../../world_builder.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("crate_mp40")(function create(world: any, world_coords: any): any {
    const z: any = world_builder.spawn_object(world, world_coords, "crate", false);
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mp40", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mp40", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mp40", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mp40", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mp40_magazine", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mp40_magazine", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mp40_magazine", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mp40_magazine", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mp40_magazine", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mp40_magazine", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mp40_magazine", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mp40_magazine", false));
    return z;
});
