import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("v2v_diesel_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // V-2V. Derated T-34 V-2 V12 diesel, 375 hp at 1500 rpm. Voroshilovets.
    // sprite reused from the Deutz diesel; this object is rarely drawn.
    const z: any = new WorldObject(world, ["deutz_diesel_65hp_engine"], AIEngine);
    z.name = "V-2V Diesel Engine";
    z.ai.fuel_type = ["diesel"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (375 hp * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 379169.492;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 750;
    return z;
});
