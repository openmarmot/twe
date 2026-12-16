/**
 * 2cm_kwk38_l55 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("2cm_kwk38_l55")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "2 cm KwK 38 L/55";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 10;
    z.ai.mechanical_accuracy_deg = 0.20;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "2cm_kwk38_l55_magazine", false
    );
    z.ai.rate_of_fire = 0.13;
    z.ai.range = 4000;
    z.ai.type = "automatic cannon";
    z.ai.use_antipersonnel = true;
    z.ai.use_antitank = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
