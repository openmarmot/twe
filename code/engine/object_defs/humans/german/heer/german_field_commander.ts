/**
 *
 * german_field_commander object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes : the only soldier who runs command-group orders. the flag
 * stays on this man. a replacement squad leader does not inherit it.
 */

import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_field_commander")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_soldier", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    world_builder.add_standard_loadout(z, world, "mp40");
    z.ai.is_field_commander = true;
    z.ai.max_morale = 110;
    z.ai.morale = z.ai.max_morale;
    return z;
});
