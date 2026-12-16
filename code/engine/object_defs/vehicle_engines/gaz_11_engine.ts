/**
 * gaz_11_engine object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("gaz_11_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // GAZ-11 car engine. Gasoline inline-6, 85 hp. Used by the GAZ-61.
    // sprite reused from the Volkswagen engine.
    const z: any = new WorldObject(world, ["volkswagen_type_82_engine"], AIEngine);
    z.name = "GAZ-11 Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375
    z.ai.max_engine_force = 85945.085;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 250;
    return z;
});
