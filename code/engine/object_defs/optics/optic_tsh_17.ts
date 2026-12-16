/**
 * optic_tsh_17 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIOptic } from "../../../ai/ai_optic.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("optic_tsh_17")(function create(world: any, world_coords: any): any {
    void world_coords;
    // D-25T gunner's sight. 4x, 16 degree field, same class as the TSh-16.
    const z: any = new WorldObject(world, ["cucumber"], AIOptic);
    z.name = "TSh-17 Optic";
    z.ai.magnification = 4;
    z.ai.field_of_view = 16;
    z.ai.optical_quality = 0.9;
    z.ai.close_range_penalty = 0.2;
    return z;
});
