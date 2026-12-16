/**
 * crate object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIContainer } from "../../../ai/ai_container.js";
import * as world_builder from "../../world_builder.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("crate")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["crate"], AIContainer);
    z.is_container = true;
    z.is_large_human_pickup = true;
    z.name = "crate";
    z.description = "A wooden supply crate";
    z.collision_radius = 20;
    z.rotation_angle = Number(random.randint(0, 359));
    z.volume = 100;
    z.no_update = true;
    return z;
});
