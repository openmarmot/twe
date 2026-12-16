/**
 * pinus_sylvestris object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("pinus_sylvestris")(function create(world: any, world_coords: any): any {
    void world_coords;
    // scots pine
    const z: any = new WorldObject(world, ["pinus_sylvestris"], AINone);
    z.name = "pinus_sylvestris";
    z.weight = 1000;
    z.rotation_angle = Number(random.randint(0, 359));
    z.no_update = true;
    return z;
});
