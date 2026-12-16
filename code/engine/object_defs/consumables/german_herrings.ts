/**
 * german_herrings object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIConsumable } from "../../../ai/ai_consumable.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("german_herrings")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["can"], AIConsumable);
    z.name = "German Herrings";
    z.description = "Canned herrings in oil";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    z.is_consumable = true;
    z.ai.health_effect = 10;
    z.ai.hunger_effect = -135;
    z.ai.thirst_effect = -5;
    z.ai.fatigue_effect = -28;
    return z;
});
