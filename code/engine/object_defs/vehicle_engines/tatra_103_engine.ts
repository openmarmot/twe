/**
 * tatra_103_engine object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("tatra_103_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Sd.Kfz. 234 engine. Air-cooled diesel V-12, about 210 hp (157 kW).
    // sprite reused from the Deutz diesel.
    const z: any = new WorldObject(world, ["deutz_diesel_65hp_engine"], AIEngine);
    z.name = "Tatra 103 Engine";
    z.ai.fuel_type = ["diesel"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375
    z.ai.max_engine_force = 212334.915;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 250;
    return z;
});
