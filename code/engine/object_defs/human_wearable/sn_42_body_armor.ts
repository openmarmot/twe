/**
 * sn_42_body_armor object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIWearable } from "../../../ai/ai_wearable.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("sn_42_body_armor")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["sn_42_body_armor"], AIWearable);
    z.name = "SN 42 Body Armor";
    z.minimum_visible_scale = 0.4;
    z.weight = 0.98;
    z.is_wearable = true;
    z.ai.wearable_region = "upper_body";
    z.ai.armor["top"] = [0, 0, 0];
    z.ai.armor["bottom"] = [0, 0, 0];
    z.ai.armor["left"] = [0, 0, 0];
    z.ai.armor["right"] = [0, 0, 0];
    z.ai.armor["front"] = [3, 0, 0];
    z.ai.armor["rear"] = [0, 0, 0];
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
