/**
 * dark_smoke object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { copy } from "../../../ts_compat/copy.js";
import { WorldObject } from "../../world_object.js";
import { AIAnimatedSprite } from "../../../ai/ai_animated_sprite.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("dark_smoke")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["dark_smoke"], AIAnimatedSprite);
    const w = [
        world_coords[0] + Number(random.randint(-7, 7)),
        world_coords[1] + Number(random.randint(-7, 7)),
    ];
    z.world_coords = copy(w);
    z.name = "dark_smoke";
    z.minimum_visible_scale = 0.2;
    z.is_particle_effect = true;
    z.rotation_angle = Number(random.randint(0, 359));
    z.ai.speed = 8;
    z.ai.rotation_speed = random.randint(80, 140);
    z.ai.rotate_time_max = 2.4;
    z.ai.move_time_max = 4;
    z.ai.alive_time_max = 5;
    z.ai.self_remove = true;
    z.no_save = true;
    return z;
});
