/**
 * vg1_5 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("vg1_5")(function create(world: any, world_coords: any): any {
    // Gustloff Volkssturmgewehr, early 1945. semi-auto only, StG 44 magazine
    const z: any = new WorldObject(world, ["vg1_5"], AIGun);
    z.name = "vg1_5";
    z.description = "A Gustloff VG 1-5 Volkssturm rifle";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 3;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "stg44_magazine", false);
    z.ai.rate_of_fire = 1.1;
    z.ai.reload_speed = 8;
    z.ai.range = 1813;
    z.ai.type = "semi auto rifle";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
