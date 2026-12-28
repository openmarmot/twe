import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("gm_6046_diesel_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // GM 6046. Twin Detroit Diesel 6-71, 375 hp. 17-pdr SP Achilles.
    // sprite reused from the Deutz diesel; this object is rarely drawn.
    const z: any = new WorldObject(world, ["deutz_diesel_65hp_engine"], AIEngine);
    z.name = "GM 6046 Diesel Engine";
    z.ai.fuel_type = ["diesel"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (375 hp * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 379169.492;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 1800;
    return z;
});
