/**
 *
 * german_waffen_ss_soldier object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { py_bool, py_eq } from "../../../../../ts_compat/py_runtime.js";

import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import built in modules
// import custom packages
export const create = register_object("german_waffen_ss_soldier")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_soldier", false);
    z.ai.max_morale = 110;
    z.ai.morale = z.ai.max_morale;
    z.ai.is_wearing_camo = true;
    z.image_list = ["ss_soldier", "ss_soldier_prone", "ss_soldier_dead"];
    // second chance at belt of MG ammo. Also get a chance from base german_soldier
    if (py_bool(py_eq(random.randint(0, 4), 0))) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    return z;
});
