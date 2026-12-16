/**
 * optic_sfl_zf_1a object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIOptic } from "../../../ai/ai_optic.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("optic_sfl_zf_1a")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["cucumber"], AIOptic);
    z.name = "SFL ZF 1a Optic";
    z.ai.magnification = 5;
    z.ai.field_of_view = 8;
    z.ai.optical_quality = 1.5;
    z.ai.close_range_penalty = 0;
    return z;
});
