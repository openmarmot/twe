/**
 * praga_ac_engine object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("praga_ac_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Hetzer and Panzer 38(t) engine. 7.75 L gasoline inline-6, 160 PS.
    // sprite reused from the HL 42; this object is rarely drawn.
    const z: any = new WorldObject(world, ["maybach_hl42"], AIEngine);
    z.name = "Praga AC Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375
    z.ai.max_engine_force = 161778.983;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 250;
    return z;
});
