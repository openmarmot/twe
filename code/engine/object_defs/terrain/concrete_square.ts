/**
 * concrete_square object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("concrete_square")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["concrete_square"], AINone);
    z.name = "concrete_square";
    z.rotation_angle = 0;
    z.no_update = true;
    return z;
});
