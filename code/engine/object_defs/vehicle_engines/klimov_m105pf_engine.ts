import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("klimov_m105pf_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Petlyakov Pe-2 M-105PF. V-12, 1,210 hp.
    // sprite reused from the Jumo 211.
    const z: any = new WorldObject(world, ["jumo_211"], AIEngine);
    z.name = "Klimov M-105PF Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 1223447.186;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 600;
    return z;
});
