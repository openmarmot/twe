/**
 * kar98k-sniper object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("kar98k-sniper")(function create(world: any, world_coords: any): any {
    // selected Kar98k with the 4x ZF39. slower aimed fire than the infantry rifle
    const z: any = new WorldObject(world, ["kar98k-sniper"], AIGun);
    z.name = "kar98k-sniper";
    z.description = "A Kar98k sniper rifle with a 4x ZF39 scope";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 1;
    z.ai.scope = true;
    z.ai.scope_magnification = 4;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "kar98k_magazine", false);
    z.ai.rate_of_fire = 3.5;
    z.ai.reload_speed = 5;
    z.ai.range = 2500;
    z.ai.type = "rifle";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
