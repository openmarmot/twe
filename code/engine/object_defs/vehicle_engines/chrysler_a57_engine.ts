import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIEngine } from "../../../ai/ai_engine.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("chrysler_a57_engine")(function create(world: any, world_coords: any): any {
    void world_coords;
    // Chrysler A57 Multibank. Five 4.1 L inline-sixes, 425 hp gross / 370 hp net.
    // Sherman VC Firefly used the A57. sprite reused from the Maybach HL 42.
    const z: any = new WorldObject(world, ["maybach_hl42"], AIEngine);
    z.name = "Chrysler A57 Engine";
    z.ai.fuel_type = ["gas_80_octane"];
    z.ai.fuel_consumption_rate = 0.0033;
    // (370 hp net * 745.7) / 0.7375, same scale as the other engines
    z.ai.max_engine_force = 374135.864;
    z.rotation_angle = Number(random.randint(0, 359));
    z.weight = 1070;
    return z;
});
