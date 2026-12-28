import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("fiat_spa_18d_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Fiat-SPA 18D. Inline-4 petrol, 70 hp. Carro Armato L6/40.
    // sprite reused from the Maybach HL 42; this object is rarely drawn.
    const z: any = new WorldObject(world, ["maybach_hl42"], AIEngine);
    z.name = "Fiat-SPA 18D Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (70 hp * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 70781.288;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 180;
    return z;
});
