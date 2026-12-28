import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("fiat_spa_15t_m41_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Fiat-SPA 15T. V-8 diesel, 145 hp. Semovente M41M da 90/53.
    // sprite reused from the Deutz diesel; this object is rarely drawn.
    const z: any = new WorldObject(world, ["deutz_diesel_65hp_engine"], AIEngine);
    z.name = "Fiat-SPA 15T Engine";
    z.ai.fuel_type = ["diesel"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (145 hp * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 146618.237;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 750;
    return z;
});
