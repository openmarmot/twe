/**
 * helmet_ssh40 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIWearable } from "../../../ai/ai_wearable.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("helmet_ssh40")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["helmet_ssh40"], AIWearable);
    z.name = "helmet_ssh40";
    z.minimum_visible_scale = 0.4;
    z.weight = 0.98;
    z.is_wearable = true;
    z.ai.wearable_region = "head";
    z.ai.armor["top"] = [1.5, 0, 0];
    z.ai.armor["bottom"] = [0, 0, 0];
    z.ai.armor["left"] = [1.5, 0, 0];
    z.ai.armor["right"] = [1.5, 0, 0];
    z.ai.armor["front"] = [1.5, 0, 0];
    z.ai.armor["rear"] = [1.5, 0, 0];
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
