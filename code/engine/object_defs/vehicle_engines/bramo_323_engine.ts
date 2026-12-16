/**
 * bramo_323_engine object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("bramo_323_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Fa 223 Drache engine. Bramo 323 Q3 nine-cylinder radial, 1000 hp.
    // the airframe burned aviation gasoline. the game gasoline is gas_80_octane.
    // sprite reused from the Jumo 211.
    const z: any = new WorldObject(world, ["jumo_211"], AIEngine);
    z.name = "Bramo 323 Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the vehicle engines
    z.ai.max_engine_force = 1011118.644;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 550;
    return z;
});
