import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("continental_r975_c4_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Continental R-975-C4. 15.9 L gasoline radial, 460 hp gross / 400 hp net.
    // M18 Hellcat engine. sprite reused from the HL 42; this object is rarely drawn.
    const z: any = new WorldObject(world, ["maybach_hl42"], AIEngine);
    z.name = "Continental R-975-C4 Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the other engines. 460 hp gross.
    z.ai.max_engine_force = 465114.576;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 415;
    return z;
});
