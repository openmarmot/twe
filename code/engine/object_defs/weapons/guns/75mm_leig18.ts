/**
 * 75mm_leig18 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * 7.5 cm le.IG 18. short infantry howitzer, L/11.8, muzzle velocity
 * about 221 m/s. Practical rate 8-12 rpm. Direct fire is for the
 * fight in front of the gun. Indirect fire reaches the charge-5
 * maximum of 3550 m, on the same scale as the ZiS-3's 13000.
 */

import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("75mm_leig18")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "7.5 cm leIG 18";
    z.no_update = true;
    z.is_gun = true;
    // shorter and slower than the KwK 37 L/24 (mechanical_accuracy 10, 0.30 deg)
    z.ai.mechanical_accuracy = 10;
    z.ai.mechanical_accuracy_deg = 0.45;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "75mm_leig18_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 8;
    z.ai.range = 4000;
    z.ai.indirect_range = 5000;
    z.ai.minimum_range = 400;
    z.ai.type = "cannon";
    // infantry gun. soft targets first. HEAT is still in the rack.
    z.ai.use_antitank = false;
    z.ai.use_antipersonnel = true;
    z.ai.direct_fire = true;
    z.ai.indirect_fire = true;
    z.ai.indirect_fire_mode = false;
    z.rotation_angle = 0;
    return z;
});
