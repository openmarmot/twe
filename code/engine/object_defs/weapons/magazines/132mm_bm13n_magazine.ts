import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIMagazine } from "../../../../ai/ai_magazine.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("132mm_bm13n_magazine")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["stg44_magazine"], AIMagazine);
    z.name = "132mm BM-13N Magazine";
    z.minimum_visible_scale = 0.4;
    z.is_gun_magazine = true;
    z.ai.compatible_guns = ["132mm_bm13n"];
    z.ai.compatible_projectiles = ["M13_132"];
    // 8 rails, one rocket above and one below each rail
    z.ai.capacity = 16;
    z.ai.disintegrating = true;
    z.rotation_angle = Number(random.randint(0, 359));
    world_builder.load_magazine(world, z);
    return z;
});
