import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIMagazine } from "../../../../ai/ai_magazine.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("37mm_flakzwilling43_magazine")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["stg44_magazine"], AIMagazine);
    z.name = "3.7 cm Flakzwilling 43 clip";
    z.minimum_visible_scale = 0.4;
    z.is_gun_magazine = true;
    z.ai.compatible_guns = [
        "37mm_flak43_zwilling",
        "37mm_flakzwilling43",
    ];
    z.ai.compatible_projectiles = [
        "Pzgr18_37_Flak43",
        "Sprgr18_37_Flak43",
        "Pzgr40_37_Flak43",
    ];
    z.ai.disintegrating = true;
    z.ai.capacity = 8;
    z.rotation_angle = Number(random.randint(0, 359));
    world_builder.load_magazine(world, z);
    return z;
});
