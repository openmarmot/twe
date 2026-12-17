/**
 * bicycle_pedals object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("bicycle_pedals")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["bicycle_pedals"], AIEngine);
    z.name = "bicycle pedals";
    z.ai.internal_combustion = false;
    // No fuel. An empty list matches every other engine and AIEngine's default.
    // The string "none" is iterated as the characters n, o, n, e.
    z.ai.fuel_type = [];
    z.ai.fuel_consumption_rate = 0;
    z.ai.max_engine_force = 13100;
    z.ai.engine_on = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
