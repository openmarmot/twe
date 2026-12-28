/**
 * 132mm_bm13n object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * BM-13N 16-rail 132 mm rocket launcher. Fires a 16-round M-13 salvo
 * at about 0.55 s between rockets. Reload of the rails is 90 s.
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("132mm_bm13n")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "132mm BM-13N";
    z.no_update = true;
    z.is_gun = true;
    // unguided rockets. looser than a tank gun
    z.ai.mechanical_accuracy = 10;
    z.ai.mechanical_accuracy_deg = 1.20;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "132mm_bm13n_magazine", false
    );
    // about 0.55 s between rockets, 8-10 s for a full 16-rocket salvo
    z.ai.rate_of_fire = 0.55;
    z.ai.reload_speed = 90;
    z.ai.range = 4000;
    z.ai.type = "cannon";
    z.ai.use_antitank = false;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
