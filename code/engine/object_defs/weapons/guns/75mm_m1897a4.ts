/**
 * 75mm_m1897a4 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 75 mm Gun M1897A4 L/36. The M3 GMC half-track gun.
 * Reuses the US 75 mm M61 APCBC and M48 HE rounds.
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("75mm_m1897a4")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "75mm M1897A4";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 1;
    z.ai.mechanical_accuracy_deg = 0.14;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "75mm_m1897a4_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 8;
    z.ai.range = 4000;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
