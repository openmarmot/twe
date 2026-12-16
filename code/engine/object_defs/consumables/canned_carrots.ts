/**
 * canned_carrots object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIConsumable } from "../../../ai/ai_consumable.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("canned_carrots")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["can"], AIConsumable);
    z.name = "Canned Carrots";
    z.description = "Canned carrots";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    z.is_consumable = true;
    z.ai.health_effect = 7;
    z.ai.hunger_effect = -130;
    z.ai.thirst_effect = -15;
    z.ai.fatigue_effect = -22;
    return z;
});
