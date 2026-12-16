/**
 * schiessbecher_grenade object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIMagazine } from "../../../../ai/ai_magazine.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("schiessbecher_grenade")(function create(world: any, world_coords: any): any {
    // ref : https://grokipedia.com/page/Schiessbecher
    const z: any = new WorldObject(world, ["stg44_magazine"], AIMagazine);
    z.name = "Sprgr_30_grenade";
    z.minimum_visible_scale = 0.4;
    z.is_gun_magazine = true;
    z.ai.compatible_guns = ["kar98k_schiessbecher"];
    z.ai.compatible_projectiles = ["Sprgr_30_grenade"];
    z.ai.capacity = 5;
    z.ai.removable = true;
    z.ai.disintegrating = true;
    z.rotation_angle = Number(random.randint(0, 359));
    world_builder.load_magazine(world, z);
    return z;
});
