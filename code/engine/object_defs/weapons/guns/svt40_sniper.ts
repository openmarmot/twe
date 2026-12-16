/**
 * svt40-sniper object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("svt40-sniper")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["svt40-sniper"], AIGun);
    z.name = "svt40-sniper";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 1;
    z.ai.scope = true;
    z.ai.scope_magnification = 3.5;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "svt40_magazine", false);
    // deliberate fire; the PU scope does the accuracy work
    z.ai.rate_of_fire = 1.4;
    z.ai.reload_speed = 6;
    z.ai.range = 2500;
    z.ai.type = "semi auto rifle";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
