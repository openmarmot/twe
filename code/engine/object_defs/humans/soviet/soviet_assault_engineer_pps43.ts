/**
 *
 * soviet_assault_engineer_pps43 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as world_builder from "../../../world_builder.js";
import { register_object } from "../../../object_registry.js";

// import custom packages
export const create = register_object("soviet_assault_engineer_pps43")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "soviet_soldier", false);
    world_builder.add_standard_loadout(z, world, "standard_soviet_gear");
    world_builder.add_standard_loadout(z, world, "pps43");
    z.add_inventory(world_builder.spawn_object(world, world_coords, "sn_42_body_armor", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "rpg43", false));
    return z;
});
