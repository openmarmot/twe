/**
 * quercus_robur_dead object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("quercus_robur_dead")(function create(world: any, world_coords: any): any {
    void world_coords;
    // shell-damaged pedunculate oak
    const z: any = new WorldObject(world, ["quercus_robur_dead"], AINone);
    z.name = "quercus_robur_dead";
    z.weight = 1000;
    z.rotation_angle = Number(random.randint(0, 359));
    z.no_update = true;
    return z;
});
