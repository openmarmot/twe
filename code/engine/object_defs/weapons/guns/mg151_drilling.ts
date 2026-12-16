/**
 * mg151 drilling object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * The Luftwaffe MG 151 Drilling. Three guns on one pedestal, one trigger.
 * fire_mode is simultaneous: every cycle fires every gun that still has a belt.
 * Set fire_mode to "sequential" and rate_of_fire to barrel_rate / 3 for a
 * staggered stream at the same combined rate.
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGunMulti } from "../../../../ai/ai_gun_multi.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

function _create(world: any, world_coords: any, gun_id: any, name: any, description: any): any {
    const z: any = new WorldObject(world, ["mg34"], AIGunMulti);
    z.name = name;
    z.description = description;
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.is_gun = true;
    // one salvo per gun cycle. each barrel keeps its own cyclic limit.
    z.ai.fire_mode = "simultaneous";
    const barrels: any[] = [];
    for (let _ = 0; _ < 3; _++) {
        const barrel: any = world_builder.spawn_object(world, world_coords, gun_id, false);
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


}
export const create_15 = register_object("mg151_15_drilling")(function create_15(world: any, world_coords: any): any {
    // Three MG 151/15. Early Sd.Kfz. 251/21 armament.
    return _create(
        world,
        world_coords,
        "mg151_15",
        "MG 151/15 Drilling",
        "A triple MG 151/15 mount. The guns fire together.",
    );


});
export const create_20 = register_object("mg151_20_drilling")(function create_20(world: any, world_coords: any): any {
    // Three MG 151/20. The later Sd.Kfz. 251/21 armament.
    return _create(
        world,
        world_coords,
        "mg151_20",
        "MG 151/20 Drilling",
        "A triple MG 151/20 mount. The guns fire together.",
    );
});
