import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIMagazine } from "../../../../ai/ai_magazine.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("gebauer_34_40am_belt")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["stg44_magazine"], AIMagazine);
    z.name = "gebauer_34_40am_belt";
    z.minimum_visible_scale = 0.4;
    z.is_gun_magazine = true;
    z.ai.compatible_guns = ["gebauer_34_40am"];
    // 8x56R is close to the 7.92 mm rows already in the table
    z.ai.compatible_projectiles = [
        "7.92x57_SSP",
        "7.92x57_SME",
        "7.92x57_SMK",
        "7.92x57_SMKH",
    ];
    z.ai.capacity = 100;
    z.ai.disintegrating = true;
    z.rotation_angle = Number(random.randint(0, 359));
    world_builder.load_magazine(world, z, "7.92x57_SME", true);
    return z;
});
