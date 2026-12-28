import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("gmc_6_71_diesel_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // GMC 6-71. 7.0 L diesel inline-six, 192 hp. Archer and Valentine diesel hulls.
    // sprite reused from the Deutz diesel; this object is rarely drawn.
    const z: any = new WorldObject(world, ["deutz_diesel_65hp_engine"], AIEngine);
    z.name = "GMC 6-71 Diesel Engine";
    z.ai.fuel_type = ["diesel"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (192 hp * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 194134.780;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 980;
    return z;
});
