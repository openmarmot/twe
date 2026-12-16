/**
 * panzerschreck_magazine object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIMagazine } from "../../../../ai/ai_magazine.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("panzerschreck_magazine")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["panzerfaust_warhead"], AIMagazine);
    z.name = "panzerschreck magazine";
    z.description = "Rocket magazine for Panzerschreck";
    z.minimum_visible_scale = 0.4;
    z.is_gun_magazine = true;
    z.ai.compatible_guns = ["panzerschreck"];
    z.ai.compatible_projectiles = ["panzerschreck"];
    z.ai.capacity = 1;
    z.ai.removable = true;
    z.ai.disintegrating = true;
    z.rotation_angle = Number(random.randint(0, 359));
    world_builder.load_magazine(world, z);
    return z;
});
