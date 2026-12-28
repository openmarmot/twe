import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("127mm_berezin_ub")(function create(world: any, world_coords: any): any {
    // Berezin UB / UBT 12.7 mm aircraft machine gun. About 1,000 rpm.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "12.7 mm Berezin UB";
    z.description = "A Soviet Berezin UB 12.7 mm aircraft machine gun";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 3;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "127mm_berezin_ub_belt", false);
    z.ai.rate_of_fire = 0.06;
    z.ai.reload_speed = 16;
    z.ai.range = 2800;
    z.ai.type = "machine gun";
    z.ai.use_antipersonnel = true;
    z.ai.use_antitank = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
