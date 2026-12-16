/**
 * optic_azp_37 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * AZP-37-1 computing collimator for the 37 mm M1939 (61-K).
 * One power, used for direct aim. Not a tank telescope.
 */

import { WorldObject } from "../../world_object.js";
import { AIOptic } from "../../../ai/ai_optic.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("optic_azp_37")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["cucumber"], AIOptic);
    z.name = "AZP-37-1";
    z.ai.magnification = 1;
    z.ai.field_of_view = 40;
    z.ai.optical_quality = 1.0;
    z.ai.close_range_penalty = 0;
    return z;
});
