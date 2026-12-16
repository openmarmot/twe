/**
 * steel_case object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { copy } from "../../../ts_compat/copy.js";
import { WorldObject } from "../../world_object.js";
import { AIAnimatedSprite } from "../../../ai/ai_animated_sprite.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("steel_case")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["steel_case"], AIAnimatedSprite);
    const w = [
        world_coords[0] + Number(random.randint(-7, 7)),
        world_coords[1] + Number(random.randint(-7, 7)),
    ];
    z.world_coords = copy(w);
    z.name = "steel_case";
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    z.ai.speed = 150;
    z.ai.rotation_speed = 800;
    z.ai.rotate_time_max = 0.8;
    z.ai.move_time_max = 0.3;
    z.ai.alive_time_max = 300;
    z.ai.self_remove = true;
    z.ai.only_remove_when_not_visible = true;
    z.no_save = true;
    return z;
});
