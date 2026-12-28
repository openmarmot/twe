import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("mikulin_am38f_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Ilyushin Il-2 AM-38F. Supercharged V-12, 1,720 hp.
    // sprite reused from the Jumo 211.
    const z: any = new WorldObject(world, ["jumo_211"], AIEngine);
    z.name = "Mikulin AM-38F Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 1739123.525;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 880;
    return z;
});
