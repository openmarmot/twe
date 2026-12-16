/**
 *
 * soviet_pps43_molotov object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as world_builder from "../../../world_builder.js";
import { register_object } from "../../../object_registry.js";

// import custom packages
export const create = register_object("soviet_pps43_molotov")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "soviet_soldier", false);
    world_builder.add_standard_loadout(z, world, "standard_soviet_gear");
    world_builder.add_standard_loadout(z, world, "pps43");
    z.add_inventory(world_builder.spawn_object(world, world_coords, "molotov_cocktail", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "molotov_cocktail", false));
    return z;
});
