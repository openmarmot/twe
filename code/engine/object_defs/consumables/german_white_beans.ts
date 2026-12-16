/**
 * german_white_beans object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIConsumable } from "../../../ai/ai_consumable.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("german_white_beans")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["can"], AIConsumable);
    z.name = "German White Beans";
    z.description = "Canned white beans in tomato sauce";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    z.is_consumable = true;
    z.ai.health_effect = 7;
    z.ai.hunger_effect = -180;
    z.ai.thirst_effect = -5;
    z.ai.fatigue_effect = -32;
    return z;
});
