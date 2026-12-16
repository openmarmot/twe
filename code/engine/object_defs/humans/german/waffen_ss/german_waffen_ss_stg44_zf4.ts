/**
 *
 * german_waffen_ss_stg44_zf4 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { py_iter } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_waffen_ss_stg44_zf4")(function create(world: any, world_coords: any): any {
    let z: any, _: any;
    z = world_builder.spawn_object(world, world_coords, "german_waffen_ss_soldier", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    z.ai.is_expert_marksman = true;
    z.add_inventory(world_builder.spawn_object(world, world_coords, "stg44-zf4", false));
    for (_ of py_iter(py_range(6).toArray())) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "stg44_magazine", false));
    }
    return z;
});
