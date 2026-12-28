import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("ford_flathead_v8_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Ford Flathead V8. 3.6 L gasoline V-8, 85 hp. Universal Carrier.
    // sprite reused from the Volkswagen engine; this object is rarely drawn.
    const z: any = new WorldObject(world, ["volkswagen_type_82_engine"], AIEngine);
    z.name = "Ford Flathead V8 Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (85 hp * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 85944.068;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 250;
    return z;
});
