/**
 * abies_alba object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("abies_alba")(function create(world: any, world_coords: any): any {
    void world_coords;
    // european silver fir
    const z: any = new WorldObject(world, ["abies_alba"], AINone);
    z.name = "abies_alba";
    z.weight = 1000;
    z.rotation_angle = Number(random.randint(0, 359));
    z.no_update = true;
    return z;
});
