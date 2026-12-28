import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("40mm_bofors_m1")(function create(world: any, world_coords: any): any {
    // 40 mm Automatic Gun M1 L/60. 4-round clips, cyclic 120 rpm.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "40 mm Automatic Gun M1";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 3;
    z.ai.mechanical_accuracy_deg = 0.18;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "40mm_bofors_m1_magazine", false
    );
    z.ai.rate_of_fire = 0.5;
    z.ai.reload_speed = 3;
    z.ai.range = 4200;
    z.ai.type = "automatic cannon";
    z.ai.use_antipersonnel = true;
    z.ai.use_antitank = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
