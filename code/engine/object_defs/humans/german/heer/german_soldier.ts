/**
 *
 * german_soldier object definition (base)
 *
 * repo : https://github.com/openmarmot/twe
 */

import { py_bool, py_eq } from "../../../../../ts_compat/py_runtime.js";

import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../world_builder.js";
import { WorldObject } from "../../../../world_object.js";
import { AIHuman } from "../../../../../ai/ai_human.js";
import * as name_gen from "../../../../name_gen.js";
import { register_object } from "../../../../object_registry.js";

// import built in modules
// import custom packages
export const create = register_object("german_soldier")(function create(world: any, world_coords: any): any {
    let z: any;
    z = new WorldObject(world, ["german_soldier", "german_soldier_prone", "german_dead"], AIHuman);
    z.name = name_gen.get_name("german");
    z.ai.speed = 30;
    z.collision_radius = 15;
    z.is_human = true;
    z.ai.is_small_arms_trained = true;
    // belt of MG ammo. fairly rare, waffen ss get a second chance at this
    if (py_bool(py_eq(random.randint(0, 8), 0))) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    return z;
});
