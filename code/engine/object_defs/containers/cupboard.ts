/**
 * cupboard object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIContainer } from "../../../ai/ai_container.js";
import * as world_builder from "../../world_builder.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("cupboard")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["cupboard"], AIContainer);
    z.is_container = true;
    z.is_large_human_pickup = true;
    z.name = "cupboard";
    z.description = "A wooden cupboard";
    z.collision_radius = 20;
    z.rotation_angle = Number(random.randint(0, 359));
    z.volume = 100;
    z.no_update = true;

    if (random.randint(0, 1) == 1) {
        z.ai.inventory.push(
            world_builder.get_random_from_list(world, world_coords, world_builder.list_household_items, false)
        );
        z.ai.inventory.push(
            world_builder.get_random_from_list(world, world_coords, world_builder.list_household_items, false)
        );
    }
    if (random.randint(0, 1) == 1) {
        z.ai.inventory.push(
            world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false)
        );
    }
    return z;
});
