import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("lycoming_o435t_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Lycoming O-435-T. 7.1 L gasoline flat-6, 192 hp gross / 162 hp net.
    // M22 Locust engine. sprite reused from the HL 42; this object is rarely drawn.
    const z: any = new WorldObject(world, ["maybach_hl42"], AIEngine);
    z.name = "Lycoming O-435-T Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the other engines. 192 hp gross.
    z.ai.max_engine_force = 194134.780;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 195;
    return z;
});
