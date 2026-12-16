/**
 * 85mm_d_5s object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("85mm_d_5s")(function create(world: any, world_coords: any): any {
    // for the su-85. same ammo as the t34-85 gun, same pen
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "85mm D-5S";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 2;
    z.ai.mechanical_accuracy_deg = 0.18;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "85mm_zis_s_53_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 20;
    z.ai.range = 4000;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
