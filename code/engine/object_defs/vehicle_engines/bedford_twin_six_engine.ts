import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("bedford_twin_six_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Bedford Twin-Six. Two Bedford inline-sixes on a common crankcase,
    // 350 hp. Churchill infantry tanks used this engine.
    // sprite reused from the Maybach HL 42; this object is rarely drawn.
    const z: any = new WorldObject(world, ["maybach_hl42"], AIEngine);
    z.name = "Bedford Twin-Six Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (350 hp * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 353864.407;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 700;
    return z;
});
