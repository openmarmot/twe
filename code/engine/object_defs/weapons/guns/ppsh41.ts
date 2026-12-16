/**
 * ppsh41 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("ppsh41")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["ppsh41"], AIGun);
    z.name = "ppsh41";
    z.description = "A Soviet PPSh-41 submachine gun";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 3;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "ppsh41_drum_magazine", false);
    // cyclic rate about 900 rpm
    z.ai.rate_of_fire = 0.067;
    z.ai.reload_speed = 7;
    z.ai.range = 1209;
    z.ai.type = "submachine gun";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
