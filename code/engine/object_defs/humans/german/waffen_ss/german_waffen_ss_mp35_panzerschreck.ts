/**
 *
 * german_waffen_ss_mp35_panzerschreck object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_waffen_ss_mp35_panzerschreck")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_waffen_ss_soldier", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    world_builder.add_standard_loadout(z, world, "panzerschreck");
    world_builder.add_standard_loadout(z, world, "mp35");
    return z;
});
