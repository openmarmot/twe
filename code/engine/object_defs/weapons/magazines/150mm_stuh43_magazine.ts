import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIMagazine } from "../../../../ai/ai_magazine.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("150mm_stuh43_magazine")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["stg44_magazine"], AIMagazine);
    z.name = "150mm_stuh43_magazine";
    z.minimum_visible_scale = 0.4;
    z.is_gun_magazine = true;
    // StuH 43 and sIG 33 fire the same 15 cm infantry rounds
    z.ai.compatible_guns = ["150mm_stuh43", "150mm_sig33"];
    // HE first, so a new round starts on Igr. 38
    z.ai.compatible_projectiles = ["Igr_38_150", "Igr_39_HlA_150"];
    z.ai.capacity = 1;
    z.ai.disintegrating = true;
    z.rotation_angle = Number(random.randint(0, 359));
    world_builder.load_magazine(world, z);
    return z;
});
