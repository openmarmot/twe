/**
 * kar98k_schiessbecher object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("kar98k_schiessbecher")(function create(world: any, world_coords: any): any {
    // kar98k with a schiessbecher device for rifle grenades
    const z: any = new WorldObject(world, ["kar98k"], AIGun);
    z.name = "kar98k";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 1;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "kar98k_magazine", false);
    // ball-ammo cycle matches the Kar98k
    z.ai.rate_of_fire = 2.5;
    z.ai.reload_speed = 5;
    z.ai.range = 2418;
    z.ai.type = "rifle";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
