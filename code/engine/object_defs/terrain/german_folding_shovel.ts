/**
 * german_folding_shovel object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../../engine/world_object.js";
import { AIThrowable } from "../../../ai/ai_throwable.js";
import { register_object } from "../../../engine/object_registry.js";

export const create = register_object("german_folding_shovel")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["german_folding_shovel"], AIThrowable);
    z.name = "german folding shovel";
    z.minimum_visible_scale = 0.4;
    z.is_throwable = true;
    z.ai.speed = 112;
    z.ai.max_speed = 112;
    z.ai.max_flight_time = 2;
    z.ai.range = 310;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
