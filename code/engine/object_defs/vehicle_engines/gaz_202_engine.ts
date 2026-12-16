/**
 * gaz_202_engine object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("gaz_202_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // One bank of the T-70 powerplant. The tank carried two GAZ-202
    // gasoline sixes, 70 hp each, paired as the GAZ-203.
    // sprite reused from the Volkswagen engine.
    const z: any = new WorldObject(world, ["volkswagen_type_82_engine"], AIEngine);
    z.name = "GAZ-202 Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375
    z.ai.max_engine_force = 70778.305;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 250;
    return z;
});
