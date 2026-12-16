/**
 * mg151_15 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("mg151_15")(function create(world: any, world_coords: any): any {
    // Mauser MG 151/15. 15x96, cyclic rate about 740 rpm. Sprite is the MG34.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "MG 151/15";
    z.description = "A Mauser MG 151/15 15mm aircraft cannon";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 10;
    z.ai.mechanical_accuracy_deg = 0.20;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "mg151_15_belt", false
    );
    z.ai.rate_of_fire = 0.081;
    z.ai.reload_speed = 15;
    z.ai.range = 4000;
    z.ai.type = "automatic cannon";
    z.ai.use_antipersonnel = true;
    z.ai.use_antitank = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
