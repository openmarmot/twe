/**
 * 88mm_25pdr object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * OQF 25-pdr Mk II. 87.6 mm L/28 field gun. The Sexton casemate gun.
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("88mm_25pdr")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "88mm_25pdr";
    z.no_update = true;
    z.is_gun = true;
    // short field gun. a bit looser than the 17-pdr
    z.ai.mechanical_accuracy = 2;
    z.ai.mechanical_accuracy_deg = 0.16;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "88mm_25pdr_magazine", false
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
