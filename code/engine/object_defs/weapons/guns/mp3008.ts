/**
 * mp3008 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("mp3008")(function create(world: any, world_coords: any): any {
    // stamped Sten copy, spring 1945. about 460 rpm
    const z: any = new WorldObject(world, ["mp3008"], AIGun);
    z.name = "mp3008";
    z.description = "A late-war MP 3008 submachine gun";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 4;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "mp3008_magazine", false);
    z.ai.rate_of_fire = 0.13;
    z.ai.reload_speed = 8;
    z.ai.range = 1209;
    z.ai.type = "submachine gun";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
