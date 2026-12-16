/**
 * small_crate object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIContainer } from "../../../ai/ai_container.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("small_crate")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["small_crate"], AIContainer);
    z.is_container = true;
    z.is_large_human_pickup = true;
    z.name = "small_crate";
    z.description = "A small wooden crate";
    z.collision_radius = 20;
    z.rotation_angle = Number(random.randint(0, 359));
    z.volume = 100;
    z.no_update = true;
    return z;
});
