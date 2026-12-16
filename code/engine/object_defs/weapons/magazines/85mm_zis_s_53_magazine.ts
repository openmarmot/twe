/**
 * 85mm_zis_s_53_magazine object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIMagazine } from "../../../../ai/ai_magazine.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("85mm_zis_s_53_magazine")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["stg44_magazine"], AIMagazine);
    z.name = "85mm_zis_s_53_magazine";
    z.minimum_visible_scale = 0.4;
    z.is_gun_magazine = true;
    z.ai.compatible_guns = ["85mm_zis_s_53", "85mm_d_5s"];
    z.ai.compatible_projectiles = ["BR-365", "BR-365k", "BR-365P", "O365k"];
    z.ai.capacity = 1;
    z.ai.disintegrating = true;
    z.rotation_angle = Number(random.randint(0, 359));
    world_builder.load_magazine(world, z);
    return z;
});
