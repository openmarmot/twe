import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("37mm_m6")(function create(world: any, world_coords: any): any {
    // 37 mm Gun M6 L/56. Stuart and Greyhound tank gun. Practical reload 3-4 s.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "37mm_m6";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 1;
    z.ai.mechanical_accuracy_deg = 0.12;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "37mm_m6_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 12;
    z.ai.range = 3200;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
