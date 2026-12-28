import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("57mm_type97")(function create(world: any, world_coords: any): any {
    // 57 mm Type 97 tank gun, L/18.5. Original Type 97 Chi-Ha turret.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "57mm_type97";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 3;
    z.ai.mechanical_accuracy_deg = 0.32;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "57mm_type97_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 6;
    z.ai.range = 2800;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
