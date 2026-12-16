/**
 * deutz_diesel_65hp_engine object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("deutz_diesel_65hp_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["deutz_diesel_65hp_engine"], AIEngine);
    z.name = "Deutz 65 HP Diesel Engine";
    z.ai.fuel_type = ["diesel"];
    z.ai.fuel_consumption_rate = 0.0033;
    z.ai.max_engine_force = 65722.7;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 250;
    return z;
});
