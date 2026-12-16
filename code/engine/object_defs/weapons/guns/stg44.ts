/**
 * stg44 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("stg44")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["stg44"], AIGun);
    z.name = "stg44";
    z.description = "A German StG 44 assault rifle";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 1;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "stg44_magazine", false);
    z.ai.rate_of_fire = 0.1;
    z.ai.reload_speed = 7;
    z.ai.range = 1913;
    z.ai.type = "assault rifle";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
