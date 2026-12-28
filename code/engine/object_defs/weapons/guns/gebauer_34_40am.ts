import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("gebauer_34_40am")(function create(world: any, world_coords: any): any {
    // 8 mm 34/40AM Gebauer tank machine gun. Twin barrels, about 1000 rpm combined.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "gebauer_34_40am";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 2;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "gebauer_34_40am_belt", false);
    z.ai.rate_of_fire = 0.06;
    z.ai.reload_speed = 12;
    z.ai.range = 2418;
    z.ai.type = "machine gun";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
