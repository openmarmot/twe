import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("white_160ax_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // White 160AX. 6.33 L gasoline inline-6, 147 hp. M2/M3 half-track engine.
    // sprite reused from the Volkswagen engine.
    const z: any = new WorldObject(world, ["volkswagen_type_82_engine"], AIEngine);
    z.name = "White 160AX Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 148634.441;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 380;
    return z;
});
