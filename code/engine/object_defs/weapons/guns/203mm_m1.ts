/**
 * 203mm_m1 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 8-inch / 203.2 mm Howitzer M1 L/25. The M43 HMC casemate gun.
 * Fires M106 HE.
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("203mm_m1")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "203mm M1 Howitzer";
    z.no_update = true;
    z.is_gun = true;
    // short howitzer. a bit looser than a tank gun
    z.ai.mechanical_accuracy = 3;
    z.ai.mechanical_accuracy_deg = 0.24;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "203mm_m1_magazine", false
    );
    z.ai.rate_of_fire = 1;
    // crews use the turret reload. separate-loading 8-inch howitzer round
    z.ai.reload_speed = 60;
    z.ai.range = 4500;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
