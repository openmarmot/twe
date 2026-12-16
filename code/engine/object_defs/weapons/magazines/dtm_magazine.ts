/**
 * dtm_magazine object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIMagazine } from "../../../../ai/ai_magazine.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("dtm_magazine")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["stg44_magazine"], AIMagazine);
    z.name = "DTM Pan Magazine";
    z.description = "A pan magazine for the DTM";
    z.minimum_visible_scale = 0.4;
    z.is_gun_magazine = true;
    z.ai.compatible_guns = ["dtm"];
    z.ai.compatible_projectiles = ["7.62x54_L", "7.62x54_D"];
    z.ai.capacity = 60;
    z.rotation_angle = Number(random.randint(0, 359));
    world_builder.load_magazine(world, z, null, true);
    return z;
});
