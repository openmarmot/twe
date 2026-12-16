/**
 * 76mm_m1940_f34 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("76mm_m1940_f34")(function create(world: any, world_coords: any): any {
    // https://en.wikipedia.org/wiki/76_mm_tank_gun_M1940_F-34
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "76mm_m1940_f34";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 2;
    z.ai.mechanical_accuracy_deg = 0.25;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "76mm_m1940_f34_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 30;
    z.ai.range = 4000;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
