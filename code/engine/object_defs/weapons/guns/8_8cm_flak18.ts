/**
 * 8_8cm_flak18 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 8.8 cm Flak 18 / 36 L/56 on the towed cruciform.
 * Same 88x571 mm L/56 rounds as the KwK 36.
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("8.8cm_flak18")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "8.8 cm Flak 18 L/56";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 1;
    z.ai.mechanical_accuracy_deg = 0.10;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "8.8cm_flak18_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 4;
    z.ai.range = 4200;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
