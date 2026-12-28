/**
 * 155mm_m1918m1 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 155 mm Gun M1918M1 L/38. The M12 GMC casemate gun.
 * Fires M101 HE and M112 APBC-HE.
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("155mm_m1918m1")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "155mm M1918M1";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 2;
    z.ai.mechanical_accuracy_deg = 0.18;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "155mm_m1918m1_magazine", false
    );
    z.ai.rate_of_fire = 1;
    // crews use the turret reload. separate-loading 155 mm gun round
    z.ai.reload_speed = 25;
    z.ai.range = 4500;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
