import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("20mm_breda_m35")(function create(world: any, world_coords: any): any {
    // 20 mm Breda Mod. 35 L/65. 8-round clips, practical rate about 120 rpm.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "20 mm Breda Mod. 35 L/65";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 8;
    z.ai.mechanical_accuracy_deg = 0.20;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "20mm_breda_m35_magazine", false
    );
    z.ai.rate_of_fire = 0.50;
    z.ai.reload_speed = 6;
    z.ai.range = 4000;
    z.ai.type = "automatic cannon";
    z.ai.use_antipersonnel = true;
    z.ai.use_antitank = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
