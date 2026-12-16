/**
 *
 * german_afv_crew_expert object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { py_bool, py_eq } from "../../../../../ts_compat/py_runtime.js";

import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import built in modules
// import custom packages
export const create = register_object("german_afv_crew_expert")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_soldier", false);
    z.image_list = ["german_afv_crew", "german_afv_crew_prone", "german_afv_crew_dead"];
    z.ai.is_afv_trained = true;
    z.ai.armor_knowledge = 0.1;
    z.ai.max_morale += 10;
    z.ai.morale = z.ai.max_morale;
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bandage", false));
    if (py_bool(py_eq(random.randint(0, 1), 0))) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "schokakola", false));
    }
    if (py_bool(py_eq(random.randint(0, 1), 0))) {
        world_builder.add_standard_loadout(z, world, "stg44");
    } else {
        world_builder.add_standard_loadout(z, world, "mp40");
    }
    return z;
});
