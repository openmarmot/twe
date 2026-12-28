import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("kin_131hp_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // KIN. 15.1 L petrol inline-4, 131 hp at 1280 rpm. Komintern tractor.
    // sprite reused from the Volkswagen engine.
    const z: any = new WorldObject(world, ["volkswagen_type_82_engine"], AIEngine);
    z.name = "KIN 131 hp Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (131 hp * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 132456.542;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 550;
    return z;
});
