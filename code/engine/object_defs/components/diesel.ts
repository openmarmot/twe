/**
 * diesel object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("diesel")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["small_clear_spill"], AINone);
    z.name = "diesel";
    z.is_liquid = true;
    z.is_solid = false;
    z.no_update = true;
    return z;
});
