import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("40mm_2pdr")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "40mm_2pdr";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 1;
    z.ai.mechanical_accuracy_deg = 0.12;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "40mm_2pdr_magazine", false
    );
    z.ai.rate_of_fire = 1;
    // Valentine Mk III reload about 3-4 s
    z.ai.reload_speed = 4;
    z.ai.range = 3500;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
