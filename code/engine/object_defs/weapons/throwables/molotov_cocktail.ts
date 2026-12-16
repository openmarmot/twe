/**
 * molotov_cocktail object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIThrowable } from "../../../../ai/ai_throwable.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("molotov_cocktail")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["green_bottle"], AIThrowable);
    z.name = "Molotov Cocktail";
    z.description = "A Molotov cocktail incendiary";
    z.minimum_visible_scale = 0.4;
    z.is_grenade = true;
    z.is_throwable = true;
    z.ai.flammable = true;
    z.ai.explode_on_contact = true;
    z.ai.flame_amount = 5;
    z.ai.max_speed = 150;
    z.ai.max_flight_time = 2.0;
    z.ai.range = 310;
    z.ai.has_fuse = true;
    z.ai.fuse_max_time = 4;
    z.ai.use_antipersonnel = true;
    z.ai.use_antitank = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
