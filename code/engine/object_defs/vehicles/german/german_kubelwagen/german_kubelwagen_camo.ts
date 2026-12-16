/**
 * 
 * german_kubelwagen_camo object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import * as world_builder from "../../../../../engine/world_builder.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_kubelwagen_camo")(function create(world: any, world_coords: any): any {
    let z: any;

    z = world_builder.spawn_object(world, world_coords, "german_kubelwagen", false);
    z.name = "Kubelwagen (camo)";
    z.image_list = ["kubelwagen_camo"];
    return z;
});
