import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("cadillac_twin_44t24_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Twin Cadillac Series 44T24. Two 5.7 L gasoline V-8s, 296 hp gross / 220 hp net combined.
    // M24 Chaffee engine pack. sprite reused from the HL 42; this object is rarely drawn.
    const z: any = new WorldObject(world, ["maybach_hl42"], AIEngine);
    z.name = "Cadillac Twin 44T24 Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the other engines. 296 hp gross combined.
    z.ai.max_engine_force = 299280.949;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 540;
    return z;
});
