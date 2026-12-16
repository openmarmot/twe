/**
 *
 * german_medic object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as world_builder from "../../../../world_builder.js";
import { register_object } from "../../../../object_registry.js";

// import custom packages
export const create = register_object("german_medic")(function create(world: any, world_coords: any): any {
    let z: any;
    z = world_builder.spawn_object(world, world_coords, "german_soldier", false);
    world_builder.add_standard_loadout(z, world, "standard_german_gear");
    // sidearm for self-defense; without this medics spawn unarmed and can
    // hit engage-enemy paths with primary_weapon is None
    world_builder.add_random_pistol_to_inventory(z, world);
    z.ai.is_medic = true;
    return z;
});
