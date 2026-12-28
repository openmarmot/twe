import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("mitsubishi_a6120vde_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Mitsubishi A6120VD(E). Air-cooled inline-6 diesel, 120 hp.
    // Type 95 Ha-Go. sprite reused from the Deutz diesel.
    const z: any = new WorldObject(world, ["deutz_diesel_65hp_engine"], AIEngine);
    z.name = "Mitsubishi A6120VDe Engine";
    z.ai.fuel_type = ["diesel"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (120 hp * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 121342.237;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 400;
    return z;
});
