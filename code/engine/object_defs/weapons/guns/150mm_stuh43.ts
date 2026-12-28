/**
 * 150mm_stuh43 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 15 cm StuH 43 L/12. The Brummbär casemate howitzer.
 * Shares Igr. 38 HE and Igr. 39 Hl/A HEAT with the sIG 33.
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("150mm_stuh43")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "15 cm StuH 43";
    z.no_update = true;
    z.is_gun = true;
    // short infantry howitzer. a bit looser than a tank gun
    z.ai.mechanical_accuracy = 6;
    z.ai.mechanical_accuracy_deg = 0.35;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "150mm_stuh43_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 22;
    z.ai.range = 4000;
    z.ai.indirect_range = 4700;
    z.ai.minimum_range = 400;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.ai.direct_fire = true;
    z.ai.indirect_fire = true;
    z.ai.indirect_fire_mode = false;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
