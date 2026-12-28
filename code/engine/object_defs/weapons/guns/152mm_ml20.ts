/**
 * 152mm_ml20 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 152 mm gun-howitzer M1937 (ML-20). Same OF-540 and BR-540
 * ammunition as the ML-20S. Separate-loading, about 17 s reload.
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("152mm_ml20")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "152mm ML-20";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 2;
    z.ai.mechanical_accuracy_deg = 0.20;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "152mm_ml20_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 17;
    z.ai.range = 4000;
    z.ai.indirect_range = 17200;
    z.ai.minimum_range = 400;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.ai.direct_fire = true;
    z.ai.indirect_fire = true;
    z.ai.indirect_fire_mode = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
