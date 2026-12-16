/**
 * mg151_15_belt object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIMagazine } from "../../../../ai/ai_magazine.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("mg151_15_belt")(function create(world: any, world_coords: any): any {
    // Disintegrating Gurt 151. 200 rounds is the common motor-cannon belt.
    const z: any = new WorldObject(world, ["stg44_magazine"], AIMagazine);
    z.name = "MG 151/15 belt";
    z.description = "A 200-round disintegrating belt for the MG 151/15";
    z.minimum_visible_scale = 0.4;
    z.is_gun_magazine = true;
    z.ai.compatible_guns = ["mg151_15", "mg151_15_drilling"];
    z.ai.compatible_projectiles = [
        "15x96_Pzgr",
        "15x96_H-Pzgr",
        "15x96_HE",
    ];
    z.ai.capacity = 200;
    z.ai.disintegrating = true;
    z.rotation_angle = Number(random.randint(0, 359));
    world_builder.load_magazine(world, z, "15x96_Pzgr", true);
    return z;
});
