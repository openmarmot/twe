/**
 * german_officer_first_aid_kit object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIMedical } from "../../../ai/ai_medical.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("german_officer_first_aid_kit")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["german_officer_first_aid_kit"], AIMedical);
    z.name = "German Officer First Aid Kit";
    z.description = "A German officer's first aid kit";
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    z.is_medical = true;
    z.ai.health_effect = 150;
    z.ai.hunger_effect = 0;
    z.ai.thirst_effect = 0;
    z.ai.fatigue_effect = -300;
    return z;
});
