import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("hercules_jxd_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Hercules JXD. 5.2 L gasoline inline-6, 110 hp. M8 Greyhound engine.
    // sprite reused from the Volkswagen engine.
    const z: any = new WorldObject(world, ["volkswagen_type_82_engine"], AIEngine);
    z.name = "Hercules JXD Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375
    z.ai.max_engine_force = 111223.051;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 340;
    return z;
});
