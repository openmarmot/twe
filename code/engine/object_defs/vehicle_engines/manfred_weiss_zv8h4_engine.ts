import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("manfred_weiss_zv8h4_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Manfred Weiss Z-V8H-4. 14.8 L gasoline V-8, 260 hp. Turán II and Zrínyi II.
    // sprite reused from the Maybach HL 42; this object is rarely drawn.
    const z: any = new WorldObject(world, ["maybach_hl42"], AIEngine);
    z.name = "Manfred Weiss Z-V8H-4 Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (260 hp * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 262890.847;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 560;
    return z;
});
