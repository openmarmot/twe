import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("ford_gaa_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Ford GAA. 18 L gasoline V-8, 500 hp at 2600 rpm.
    // M4A3 Shermans used the GAA. The M26 used the closely related GAF.
    // sprite reused from the Maybach HL 42; this object is rarely drawn.
    const z: any = new WorldObject(world, ["maybach_hl42"], AIEngine);
    z.name = "Ford GAA Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (horsepower * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 505559.322;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 680;
    return z;
});
