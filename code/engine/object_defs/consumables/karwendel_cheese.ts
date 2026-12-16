/**
 * karwendel-cheese object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIConsumable } from "../../../ai/ai_consumable.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("karwendel-cheese")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["karwendel-cheese"], AIConsumable);
    z.name = "Karwendel cheese";
    z.description = "Hard German mountain cheese";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    z.is_consumable = true;
    z.ai.health_effect = 15;
    z.ai.hunger_effect = -280;
    z.ai.thirst_effect = -5;
    z.ai.fatigue_effect = -55;
    return z;
});
