/**
 * cucumber object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIConsumable } from "../../../ai/ai_consumable.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("cucumber")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["cucumber"], AIConsumable);
    z.name = "cucumber";
    z.description = "A green cucumber";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    z.is_consumable = true;
    z.ai.health_effect = 5;
    z.ai.hunger_effect = -45;
    z.ai.thirst_effect = -35;
    z.ai.fatigue_effect = -8;
    return z;
});
