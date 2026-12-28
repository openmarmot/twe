import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIMagazine } from "../../../../ai/ai_magazine.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("30mm_mk103_belt")(function create(world: any, world_coords: any): any {
    // 100-round belt. Compatible with the single gun and the Kugelblitz twin.
    const z: any = new WorldObject(world, ["stg44_magazine"], AIMagazine);
    z.name = "3 cm MK 103 belt";
    z.minimum_visible_scale = 0.4;
    z.is_gun_magazine = true;
    z.ai.compatible_guns = ["30mm_mk103", "30mm_mk103_twin"];
    z.ai.compatible_projectiles = ["Pzgr40_30_MK103", "MGeschoss_30_MK103"];
    z.ai.capacity = 100;
    z.ai.disintegrating = true;
    z.rotation_angle = Number(random.randint(0, 359));
    world_builder.load_magazine(world, z, "Pzgr40_30_MK103", true);
    return z;
});
