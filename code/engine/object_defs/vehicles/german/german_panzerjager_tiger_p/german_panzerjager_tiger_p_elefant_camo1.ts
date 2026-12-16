/**
 * 
 * german_panzerjager_tiger_p_elefant_camo1 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import * as world_builder from "../../../../../engine/world_builder.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_panzerjager_tiger_p_elefant_camo1")(function create(world: any, world_coords: any): any {
    let z: any;

    z = world_builder.spawn_object(world, world_coords, "german_panzerjager_tiger_p_elefant", false);
    z.image_list = ["elefant_camo_1"];
    return z;
});
