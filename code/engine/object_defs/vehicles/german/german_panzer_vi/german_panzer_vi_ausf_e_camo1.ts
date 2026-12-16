/**
 * 
 * german_panzer_vi_ausf_e_camo1 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_get } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_panzer_vi_ausf_e_camo1")(function create(world: any, world_coords: any): any {
    let z: any;

    z = world_builder.spawn_object(world, world_coords, "german_panzer_vi_ausf_e", false);
    z.image_list = ["panzer_vi_ausf_e_chassis_camo1"];
    py_get(z.ai.turrets, 0).image_list = ["panzer_vi_ausf_e_turret_camo1"];
    return z;
});
