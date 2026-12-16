/**
 * 45mm_19k object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("45mm_19k")(function create(world: any, world_coords: any): any {
    // ref https://en.wikipedia.org/wiki/45_mm_anti-tank_gun_M1932_(19-K)#Tank_gun_20-K
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "45mm 19k";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 2;
    z.ai.mechanical_accuracy_deg = 0.28;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "45mm_19k_magazine", false);
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 26;
    z.ai.range = 4000;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
