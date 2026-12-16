/**
 *
 * civilian_man object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { py_bool, py_eq, py_round, py_set } from "../../../../ts_compat/py_runtime.js";

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../world_object.js";
import { AIHuman } from "../../../../ai/ai_human.js";
import * as name_gen from "../../../name_gen.js";
import { register_object } from "../../../object_registry.js";

// import built in modules
// import custom packages
export const create = register_object("civilian_man")(function create(world: any, world_coords: any): any {
    let z: any;
    z = new WorldObject(world, ["civilian_man", "civilian_prone", "civilian_dead"], AIHuman);
    z.name = name_gen.get_name("civilian");
    z.ai.speed = 30;
    z.ai.max_morale = 70;
    z.ai.morale = z.ai.max_morale;
    z.ai.is_civilian = true;
    z.collision_radius = 15;
    z.is_human = true;
    if (py_bool(py_eq(random.randint(0, 1), 1))) {
        py_set(z.ai.wallet, "Polish Zloty", py_round(random.uniform(0.05, 1.5), 2));
    }
    if (py_bool(py_eq(random.randint(0, 1), 1))) {
        py_set(z.ai.wallet, "Soviet Ruble", py_round(random.uniform(0.05, 1.5), 2));
    }
    if (py_bool(py_eq(random.randint(0, 1), 1))) {
        py_set(z.ai.wallet, "German Reichsmark", py_round(random.uniform(0.05, 1.5), 2));
    }
    return z;
});
