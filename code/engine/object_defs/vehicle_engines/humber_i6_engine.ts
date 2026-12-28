import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("humber_i6_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Humber Super Snipe inline-6. 4.1 L gasoline, 87 hp.
    // Humber Scout Car engine. sprite reused from the Volkswagen engine.
    const z: any = new WorldObject(world, ["volkswagen_type_82_engine"], AIEngine);
    z.name = "Humber Inline-6 Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 87967.322;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 250;
    return z;
});
