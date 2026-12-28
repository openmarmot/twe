import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("willys_l134_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Willys L134 Go-Devil. 2.2 L gasoline inline-4, 60 hp gross / 54 hp net.
    // sprite reused from the Volkswagen engine.
    const z: any = new WorldObject(world, ["volkswagen_type_82_engine"], AIEngine);
    z.name = "Willys L134 Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375. 60 hp gross.
    z.ai.max_engine_force = 60667.119;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 180;
    return z;
});
