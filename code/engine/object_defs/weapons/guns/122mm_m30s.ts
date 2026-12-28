/**
 * 122mm_m30s object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 122 mm M-30S L/22.7 howitzer. The SU-122 casemate gun.
 * Same OF-462 HE filler as the D-25T OF-471, about 3.6 kg TNT.
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("122mm_m30s")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "122mm M-30S";
    z.no_update = true;
    z.is_gun = true;
    // short howitzer. a bit looser than the D-25T
    z.ai.mechanical_accuracy = 3;
    z.ai.mechanical_accuracy_deg = 0.22;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "122mm_m30s_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 22;
    z.ai.range = 4000;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
