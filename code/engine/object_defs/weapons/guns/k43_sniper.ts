/**
 * k43-sniper object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("k43-sniper")(function create(world: any, world_coords: any): any {
    // selected K43 with the 4x ZF4. deliberate semi-auto, same magazine as the infantry rifle
    const z: any = new WorldObject(world, ["k43-sniper"], AIGun);
    z.name = "k43-sniper";
    z.description = "A K43 sniper rifle with a 4x ZF4 scope";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 1;
    z.ai.scope = true;
    z.ai.scope_magnification = 4;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "k43_magazine", false);
    z.ai.rate_of_fire = 1.4;
    z.ai.reload_speed = 6;
    z.ai.range = 2500;
    z.ai.type = "semi auto rifle";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
