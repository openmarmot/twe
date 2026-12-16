/**
 * nagant_m1895_magazine object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIMagazine } from "../../../../ai/ai_magazine.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("nagant_m1895_magazine")(function create(world: any, world_coords: any): any {
    // the cylinder. spare "magazines" are loose-round refills
    const z: any = new WorldObject(world, ["stg44_magazine"], AIMagazine);
    z.name = "nagant_m1895_magazine";
    z.description = "Seven rounds of 7.62x38mmR for the Nagant revolver";
    z.minimum_visible_scale = 0.4;
    z.is_gun_magazine = true;
    z.ai.compatible_guns = ["nagant_m1895"];
    z.ai.compatible_projectiles = ["7.62x38R"];
    z.ai.capacity = 7;
    z.ai.removable = false;
    z.rotation_angle = Number(random.randint(0, 359));
    world_builder.load_magazine(world, z);
    return z;
});
