/**
 * betula_pendula object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("betula_pendula")(function create(world: any, world_coords: any): any {
    void world_coords;
    // silver birch
    const z: any = new WorldObject(world, ["betula_pendula"], AINone);
    z.name = "betula_pendula";
    z.weight = 1000;
    z.rotation_angle = Number(random.randint(0, 359));
    z.no_update = true;
    return z;
});
