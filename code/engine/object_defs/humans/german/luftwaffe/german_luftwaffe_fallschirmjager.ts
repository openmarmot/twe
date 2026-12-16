/**
 *
 * german_luftwaffe_fallschirmjager object definition (base)
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Fallschirmjäger. Elite Luftwaffe infantry, morale with the Waffen-SS.
 * By 1944 most of them fought in the blue-grey Fliegerbluse. The
 * splinter jump smock is a later skin. The sprite is the ground-crew
 * uniform until that art exists. Weapon files spawn this body and add
 * the loadout.
 */

import { py_bool, py_eq } from "../../../../../ts_compat/py_runtime.js";

import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import built in modules
// import custom packages
export const create = register_object("german_luftwaffe_fallschirmjager")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_soldier", false);
    z.ai.max_morale = 110;
    z.ai.morale = z.ai.max_morale;
    z.image_list = ["luftwaffe_ground_crew", "luftwaffe_ground_crew_prone", "luftwaffe_ground_crew_dead"];
    // second chance at an MG belt. german_soldier already rolls once.
    // a Fallschirmjäger gruppe carried the gun's ammunition
    if (py_bool(py_eq(random.randint(0, 4), 0))) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    return z;
});
