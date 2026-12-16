/**
 * gaz_mm_engine object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("gaz_mm_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // GAZ-MM truck engine. Gasoline inline-4, 50 hp. Used by the BA-64
    // and the T-20 Komsomolets.
    // sprite reused from the Volkswagen engine.
    const z: any = new WorldObject(world, ["volkswagen_type_82_engine"], AIEngine);
    z.name = "GAZ-MM Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375
    z.ai.max_engine_force = 50555.932;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 250;
    return z;
});
