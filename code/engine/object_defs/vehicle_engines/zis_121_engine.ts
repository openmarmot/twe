import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("zis_121_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // ZiS-121 truck engine. Gasoline inline-6, 92 hp at 2600 rpm.
    // Used by the ZiS-151. sprite reused from the Volkswagen engine.
    const z: any = new WorldObject(world, ["volkswagen_type_82_engine"], AIEngine);
    z.name = "ZiS-121 Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375
    z.ai.max_engine_force = 93022.915;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 250;
    return z;
});
