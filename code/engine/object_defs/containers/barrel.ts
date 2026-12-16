/**
 * barrel object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIContainer } from "../../../ai/ai_container.js";
import * as world_builder from "../../world_builder.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("barrel")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["barrel"], AIContainer);
    z.is_container = true;
    z.volume = 208;
    z.name = "barrel";
    z.description = "A wooden barrel";
    z.collision_radius = 15;
    z.rotation_angle = Number(random.randint(0, 359));
    z.no_update = true;
    if (random.randint(0, 1) == 1) {
        world_builder.fill_container(world, z, "water");
    }
    return z;
});
