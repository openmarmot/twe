import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("23mm_vya23")(function create(world: any, world_coords: any): any {
    // Volkov-Yartsev VYa-23. Belt-fed, about 600 rpm. Sprite is the MG34.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "23 mm VYa-23";
    z.description = "A Soviet 23 mm VYa-23 aircraft cannon";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 8;
    z.ai.mechanical_accuracy_deg = 0.20;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "23mm_vya23_belt", false
    );
    z.ai.rate_of_fire = 0.10;
    z.ai.reload_speed = 18;
    z.ai.range = 4000;
    z.ai.type = "automatic cannon";
    z.ai.use_antipersonnel = true;
    z.ai.use_antitank = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
