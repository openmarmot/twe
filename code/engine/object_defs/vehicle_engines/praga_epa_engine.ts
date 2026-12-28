import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("praga_epa_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Panzer 38(t) and Grille Ausf. H engine. 7.75 L gasoline inline-6,
    // 150 PS. The later Hetzer used the 160 PS Praga AC.
    // sprite reused from the HL 42; this object is rarely drawn.
    const z: any = new WorldObject(world, ["maybach_hl42"], AIEngine);
    z.name = "Praga EPA Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 151667.797;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 250;
    return z;
});
