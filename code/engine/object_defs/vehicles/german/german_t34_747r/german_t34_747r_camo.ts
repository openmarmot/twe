/**
 * 
 * german_t34_747r_camo object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_get } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_t34_747r_camo")(function create(world: any, world_coords: any): any {
    let z: any;

    z = world_builder.spawn_object(world, world_coords, "soviet_t34_76_model_1943", false);
    z.name = "T34 747r";
    z.image_list = ["t34_747r_chassis_camo"];
    py_get(z.ai.turrets, 0).image_list = ["t34_747r_turret_camo"];
    return z;
});
