import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("40mm_37_42m")(function create(world: any, world_coords: any): any {
    // 40 mm 37/42M L/45. Toldi IIa tank gun.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "40mm 37/42M L/45";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 2;
    z.ai.mechanical_accuracy_deg = 0.22;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "40mm_37_42m_magazine", false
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
