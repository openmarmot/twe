/**
 * optic_rbl_f16 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIOptic } from "../../../ai/ai_optic.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("optic_rbl_f16")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Rundblickfernrohr 16. panoramic dial sight on the leIG 18.
    const z: any = new WorldObject(world, ["cucumber"], AIOptic);
    z.name = "Rbl.F.16";
    z.ai.magnification = 4;
    z.ai.field_of_view = 10;
    z.ai.optical_quality = 1.0;
    z.ai.close_range_penalty = 0;
    return z;
});
