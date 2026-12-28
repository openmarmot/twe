import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("762mm_shkas")(function create(world: any, world_coords: any): any {
    // ShKAS 7.62 mm aircraft machine gun. About 1,800 rpm.
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "7.62 mm ShKAS";
    z.description = "A Soviet ShKAS 7.62 mm aircraft machine gun";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 3;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "762mm_shkas_belt", false);
    z.ai.rate_of_fire = 0.033;
    z.ai.reload_speed = 16;
    z.ai.range = 2418;
    z.ai.type = "machine gun";
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
