import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("continental_r975_c1_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Continental / Wright R-975-C1. 15.9 L gasoline radial, 400 hp gross / 350 hp net.
    // M12 and M7 engine. sprite reused from the HL 42; this object is rarely drawn.
    const z: any = new WorldObject(world, ["maybach_hl42"], AIEngine);
    z.name = "Continental R-975-C1 Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the other engines. 400 hp gross.
    z.ai.max_engine_force = 404447.458;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 415;
    return z;
});
