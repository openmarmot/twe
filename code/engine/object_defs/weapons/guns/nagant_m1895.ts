/**
 * nagant_m1895 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("nagant_m1895")(function create(world: any, world_coords: any): any {
    // double-action revolver. gate-loaded, so a refill is slower than the TT-33
    const z: any = new WorldObject(world, ["nagant_m1895"], AIGun);
    z.name = "nagant_m1895";
    z.description = "A Soviet M1895 Nagant revolver";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 4;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "nagant_m1895_magazine", false);
    z.ai.rate_of_fire = 1.1;
    z.ai.reload_speed = 9;
    z.ai.range = 604;
    z.ai.type = "pistol";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
