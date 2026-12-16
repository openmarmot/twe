/**
 * blood_splatter object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIAnimatedSprite } from "../../../ai/ai_animated_sprite.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("blood_splatter")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["blood_splatter"], AIAnimatedSprite);
    z.name = "blood_splatter";
    z.minimum_visible_scale = 0.3;
    // not a particle effect so it gets positioned as a
    // default 2, which is under the bodies (containers)
    z.rotation_angle = Number(random.randint(0, 359));
    z.ai.speed = 0;
    z.ai.rotation_speed = 0;
    z.ai.rotate_time_max = 0;
    z.ai.move_time_max = 0;
    z.ai.alive_time_max = 300;
    z.ai.self_remove = true;
    z.ai.only_remove_when_not_visible = true;
    z.no_save = true;
    return z;
});
