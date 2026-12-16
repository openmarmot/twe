/**
 * bandage object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIMedical } from "../../../ai/ai_medical.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("bandage")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["bandage"], AIMedical);
    z.name = "bandage";
    z.description = "A roll of medical bandage";
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    z.is_medical = true;
    z.ai.health_effect = 50;
    z.ai.hunger_effect = 0;
    z.ai.thirst_effect = 0;
    z.ai.fatigue_effect = 0;
    return z;
});
