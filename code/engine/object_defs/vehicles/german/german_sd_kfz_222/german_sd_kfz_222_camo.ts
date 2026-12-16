/**
 * 
 * german_sd_kfz_222_camo object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import * as world_builder from "../../../../../engine/world_builder.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_sd_kfz_222_camo")(function create(world: any, world_coords: any): any {
    let z: any;

    z = world_builder.spawn_object(world, world_coords, "german_sd_kfz_222", false);
    z.name = "Sd.Kfz.222";
    z.image_list = ["sd_kfz_222_chassis_camo"];
    return z;
});
