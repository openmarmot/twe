/**
 *
 * german_luftwaffe_ground_crew object definition (base)
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Luftwaffe ground troops who were not Fallschirmjäger: airfield
 * companies, flak gunners fighting as infantry, and 1945 alarm units.
 * The uniform is the blue-grey Fliegerbluse. Morale is under a Heer
 * rifleman because these men were not trained as infantry. Weapon
 * files spawn this body and add the loadout.
 */

import { py_bool, py_eq } from "../../../../../ts_compat/py_runtime.js";

import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import built in modules
// import custom packages
export const create = register_object("german_luftwaffe_ground_crew")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_soldier", false);
    // airfield and flak troops. rifle drill, not infantry veterans
    z.ai.max_morale = 95;
    z.ai.morale = z.ai.max_morale;
    z.image_list = ["luftwaffe_ground_crew", "luftwaffe_ground_crew_prone", "luftwaffe_ground_crew_dead"];
    // spare MG 15 saddle drum. ground crews kept aircraft drums on hand.
    // german_soldier can also roll an mg34 belt
    if (py_bool(py_eq(random.randint(0, 5), 0))) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg15_drum_magazine", false));
    }
    return z;
});
