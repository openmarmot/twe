/**
 *
 * german_luftwaffe_ground_crew_pistol object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Flak gunners and ground staff often had a sidearm and no rifle.
 * The P38 was the late-war issue pistol. Luftwaffe depots still
 * held a lot of P08s.
 */

import { py_bool, py_eq } from "../../../../../ts_compat/py_runtime.js";

import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import built in modules
// import custom packages
export const create = register_object("german_luftwaffe_ground_crew_pistol")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_luftwaffe_ground_crew", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    // about one in three still drew the older Luger
    if (py_bool(py_eq(random.randint(0, 2), 0))) {
        world_builder.add_standard_loadout(z, world, "luger_p08");
    } else {
        world_builder.add_standard_loadout(z, world, "walther_p38");
    }
    return z;
});
