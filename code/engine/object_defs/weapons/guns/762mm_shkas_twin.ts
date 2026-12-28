/**
 * 762mm_shkas_twin object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Twin ShKAS wing guns of the Il-2. fire_mode is simultaneous.
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGunMulti } from "../../../../ai/ai_gun_multi.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("762mm_shkas_twin")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGunMulti);
    z.name = "7.62 mm ShKAS twin";
    z.description = "A twin ShKAS mount. The guns fire together.";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.fire_mode = "simultaneous";
    const barrels: any[] = [];
    for (let _ = 0; _ < 2; _++) {
        const barrel: any = world_builder.spawn_object(world, world_coords, "762mm_shkas", false);
        barrel.ai.spawn_case = false;
        barrels.push(barrel);
    }
    z.ai.adopt_barrels(barrels);
    z.ai.rate_of_fire = barrels[0].ai.rate_of_fire;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
