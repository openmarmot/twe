/**
 * g41w object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("g41w")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["k43"], AIGun);
    z.name = "g41w";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 2;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "g41w_magazine", false);
    // aimed semi-auto. fixed magazine, refilled with two stripper clips
    z.ai.rate_of_fire = 1.0;
    z.ai.reload_speed = 10;
    z.ai.range = 2418;
    z.ai.type = "semi auto rifle";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
