import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("105mm_40_43m")(function create(world: any, world_coords: any): any {
    // 105 mm 40/43M L/20.5. Zrínyi II assault howitzer.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "105mm 40/43M L/20.5";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 3;
    z.ai.mechanical_accuracy_deg = 0.26;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "105mm_40_43m_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 9;
    z.ai.range = 4000;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
