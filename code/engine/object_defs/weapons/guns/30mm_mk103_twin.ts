/**
 * 30mm_mk103_twin object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Twin 3 cm MK 103/38 mount used on the Flakpanzer IV Kugelblitz.
 * fire_mode is simultaneous: one cycle fires both guns.
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGunMulti } from "../../../../ai/ai_gun_multi.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("30mm_mk103_twin")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGunMulti);
    z.name = "3 cm MK 103/38 twin";
    z.description = "A twin 3 cm MK 103/38 mount. The guns fire together.";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    z.ai.fire_mode = "simultaneous";
    const barrels: any[] = [];
    for (let _ = 0; _ < 2; _++) {
        const barrel: any = world_builder.spawn_object(world, world_coords, "30mm_mk103", false);
        barrel.ai.smoke_on_fire = true;
        barrel.ai.smoke_type = "cannon";
        barrel.ai.smoke_offset = [-40, 0];
        barrel.ai.spawn_case = false;
        barrels.push(barrel);
    }
    z.ai.adopt_barrels(barrels);
    z.ai.rate_of_fire = barrels[0].ai.rate_of_fire;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
