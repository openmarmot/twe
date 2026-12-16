/**
 * wood_quarter object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("wood_quarter")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["wood_log"], AINone);
    z.name = "wood quarter";
    z.minimum_visible_scale = 0.4;
    z.is_large_human_pickup = true;
    z.rotation_angle = Number(random.randint(0, 359));
    z.no_update = true;
    return z;
});
