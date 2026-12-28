import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("75mm_m2_howitzer")(function create(world: any, world_coords: any): any {
    // 75 mm Howitzer M2/M3 L/15.9. M8 Scott turret gun. Practical reload 5-6 s.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "75mm_m2_howitzer";
    z.no_update = true;
    z.is_gun = true;
    // short howitzer. a bit looser than the 75 mm M3
    z.ai.mechanical_accuracy = 3;
    z.ai.mechanical_accuracy_deg = 0.22;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "75mm_m2_howitzer_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 20;
    z.ai.range = 4000;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
