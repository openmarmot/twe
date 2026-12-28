import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("47mm_type1")(function create(world: any, world_coords: any): any {
    // 47 mm Type 1 tank gun, L/48. Shinhoto Chi-Ha.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "47mm_type1";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 1;
    z.ai.mechanical_accuracy_deg = 0.14;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "47mm_type1_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 5;
    z.ai.range = 4000;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
