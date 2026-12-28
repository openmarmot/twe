import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("type97_77mm_mg")(function create(world: any, world_coords: any): any {
    // 7.7 mm Type 97 tank machine gun. 20-round feed strips, about 500 rpm.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "type97_77mm_mg";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 2;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "type97_77mm_mg_magazine", false);
    z.ai.rate_of_fire = 0.12;
    z.ai.reload_speed = 8;
    z.ai.range = 2418;
    z.ai.type = "machine gun";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
