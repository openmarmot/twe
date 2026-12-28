import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("rolls_royce_meteor_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Rolls-Royce Meteor. 27 L petrol V-12, 600 hp. Cromwell and Comet.
    // sprite reused from the Maybach HL 42; this object is rarely drawn.
    const z: any = new WorldObject(world, ["maybach_hl42"], AIEngine);
    z.name = "Rolls-Royce Meteor Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (600 hp * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 606711.186;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 744;
    return z;
});
