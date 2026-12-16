/**
 *
 * soviet_soldier object definition (base)
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../../world_object.js";
import { AIHuman } from "../../../../ai/ai_human.js";
import * as name_gen from "../../../name_gen.js";
import { register_object } from "../../../object_registry.js";

// import custom packages
export const create = register_object("soviet_soldier")(function create(world: any, world_coords: any): any {
    let z: any;
    z = new WorldObject(world, ["soviet_soldier", "soviet_soldier_prone", "soviet_dead"], AIHuman);
    z.name = name_gen.get_name("soviet");
    z.ai.speed = 30;
    z.collision_radius = 15;
    z.is_human = true;
    z.ai.is_small_arms_trained = true;
    return z;
});
