import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("gmc_4_71_diesel_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // GMC 4-71. 4.65 L 2-stroke diesel inline-4, 110 hp at 2000 rpm. Ya-12.
    // sprite reused from the Deutz diesel; this object is rarely drawn.
    const z: any = new WorldObject(world, ["deutz_diesel_65hp_engine"], AIEngine);
    z.name = "GMC 4-71 Diesel Engine";
    z.ai.fuel_type = ["diesel"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (110 hp * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 111223.729;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 700;
    return z;
});
