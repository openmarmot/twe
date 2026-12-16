/**
 * 37mm_m1939_k61 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("37mm_m1939_k61")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "37 mm M1939 (61-K)";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 2;
    z.ai.mechanical_accuracy_deg = 0.20;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "37mm_m1939_k61_magazine", false
    );
    // cyclic is 160-170 rpm. the turret adds the clip change on top
    z.ai.rate_of_fire = 0.36;
    z.ai.reload_speed = 3;
    z.ai.range = 4000;
    z.ai.type = "automatic cannon";
    z.ai.use_antipersonnel = true;
    z.ai.use_antitank = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
