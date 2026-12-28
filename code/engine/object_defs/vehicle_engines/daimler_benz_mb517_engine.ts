import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("daimler_benz_mb517_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Daimler-Benz MB 517. 44.5 L diesel V-12, 1,200 hp.
    // Panzerkampfwagen VIII Maus. sprite reused from the Deutz diesel.
    const z: any = new WorldObject(world, ["deutz_diesel_65hp_engine"], AIEngine);
    z.name = "Daimler-Benz MB 517 Engine";
    z.ai.fuel_type = ["diesel"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 1213422.373;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 1800;
    return z;
});
