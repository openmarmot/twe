/**
 * g41w_magazine object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIMagazine } from "../../../../ai/ai_magazine.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("g41w_magazine")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["stg44_magazine"], AIMagazine);
    z.name = "g41w_magazine";
    z.minimum_visible_scale = 0.4;
    z.is_gun_magazine = true;
    z.ai.compatible_guns = ["g41w"];
    z.ai.compatible_projectiles = [
        "7.92x57_SSP",
        "7.92x57_SME",
        "7.92x57_SMK",
        "7.92x57_SMKH",
    ];
    z.ai.capacity = 10;
    // fixed magazine. inventory "magazines" are stripper-clip refills
    z.ai.removable = false;
    z.rotation_angle = Number(random.randint(0, 359));
    world_builder.load_magazine(world, z);
    return z;
});
