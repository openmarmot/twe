/**
 * 380mm_rw61 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 38 cm StuM RW 61 L/5.4 rocket mortar. The Sturmtiger casemate gun.
 * HE rocket only. Practical in-game reload is about 90 s.
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("380mm_rw61")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "38 cm StuM RW 61";
    z.no_update = true;
    z.is_gun = true;
    // short rocket mortar. looser than a tank gun
    z.ai.mechanical_accuracy = 8;
    z.ai.mechanical_accuracy_deg = 0.40;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "380mm_rw61_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 90;
    z.ai.range = 4000;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
