import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("maybach_hl66p_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Panzer II Ausf. L Luchs engine. 6.75 L gasoline inline-6, 180 PS.
    // sprite reused from the HL 42; this object is rarely drawn.
    const z: any = new WorldObject(world, ["maybach_hl42"], AIEngine);
    z.name = "Maybach HL 66 P Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the other Maybach engines
    z.ai.max_engine_force = 182001.356;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 450;
    return z;
});
