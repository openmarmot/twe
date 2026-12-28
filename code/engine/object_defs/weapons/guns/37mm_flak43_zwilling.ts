import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("37mm_flak43_zwilling")(function create(world: any, world_coords: any): any {
    // One barrel of the 3.7 cm Flakzwilling 43. Cyclic 250 rpm, 8-round clips.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "3.7 cm Flak 43 Zwilling barrel";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 4;
    z.ai.mechanical_accuracy_deg = 0.18;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "37mm_flakzwilling43_magazine", false
    );
    z.ai.rate_of_fire = 0.24;
    z.ai.reload_speed = 4;
    z.ai.range = 4200;
    z.ai.type = "automatic cannon";
    z.ai.use_antipersonnel = true;
    z.ai.use_antitank = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
