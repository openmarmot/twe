import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("opel_blitz_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Opel Blitz 3.6 L inline-6, 68 hp. Cargo truck and ambulance.
    // sprite reused from the Volkswagen engine.
    const z: any = new WorldObject(world, ["volkswagen_type_82_engine"], AIEngine);
    z.name = "Opel Blitz 3.6 Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 68755.661;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 250;
    return z;
});
