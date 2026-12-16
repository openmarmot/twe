/**
 * 75mm_kwk37_l24 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("75mm_kwk37_l24")(function create(world: any, world_coords: any): any {
    // ref : https://en.wikipedia.org/wiki/7.5_cm_KwK_37
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "75mm KWK 37 L24";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 10;
    z.ai.mechanical_accuracy_deg = 0.30;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "75mm_kwk37_l24_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.range = 4000;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = 0;
    return z;
});
