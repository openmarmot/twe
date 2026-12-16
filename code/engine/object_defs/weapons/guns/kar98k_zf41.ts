/**
 * kar98k-zf41 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("kar98k-zf41")(function create(world: any, world_coords: any): any {
    // squad marksman rifle. 1.5x long-eye-relief ZF41, not a sniper rifle
    const z: any = new WorldObject(world, ["kar98k-zf41"], AIGun);
    z.name = "kar98k-zf41";
    z.description = "A Kar98k with a 1.5x ZF41 sharpshooter scope";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 1;
    z.ai.scope = true;
    z.ai.scope_magnification = 1.5;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "kar98k_magazine", false);
    z.ai.rate_of_fire = 2.5;
    z.ai.reload_speed = 5;
    z.ai.range = 2418;
    z.ai.type = "rifle";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
