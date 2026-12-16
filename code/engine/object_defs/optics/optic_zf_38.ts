/**
 * optic_zf_38 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIOptic } from "../../../ai/ai_optic.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("optic_zf_38")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["cucumber"], AIOptic);
    z.name = "ZF 3x8 Optic";
    z.ai.magnification = 3;
    z.ai.field_of_view = 8;
    z.ai.optical_quality = 1.5;
    z.ai.close_range_penalty = 0;
    return z;
});
