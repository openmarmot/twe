/**
 * walther_p38 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("walther_p38")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["walther_p38"], AIGun);
    z.name = "Walther P38";
    z.description = "A Walther P38 pistol";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 4;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "p38_magazine", false);
    z.ai.rate_of_fire = 0.7;
    z.ai.reload_speed = 5;
    z.ai.range = 604;
    z.ai.type = "pistol";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
