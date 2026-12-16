/**
 * kharkiv_v2-is_engine object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("kharkiv_v2-is_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // V-2-IS (V-2-10), 520 PS. Same force scale as the V-2-34:
    // (horsepower * 745.7) / 0.7375
    const z: any = new WorldObject(world, ["deutz_diesel_65hp_engine"], AIEngine);
    z.name = "Kharkiv V-2-IS Engine";
    z.ai.fuel_type = ["diesel"];
    z.ai.fuel_consumption_rate = 0.0033;
    z.ai.max_engine_force = 525781.695;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 250;
    return z;
});
