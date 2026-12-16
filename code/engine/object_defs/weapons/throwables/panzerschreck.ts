/**
 * panzerschreck object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("panzerschreck")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["panzerschreck", "panzerschreck"], AIGun);
    z.name = "panzerschreck";
    z.description = "A Panzerschreck anti-tank rocket launcher";
    z.no_update = true;
    z.minimum_visible_scale = 0.4;
    z.ai.mechanical_accuracy = 10;
    z.ai.speed = 300;
    z.is_handheld_antitank = true;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "panzerschreck_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 25;
    z.ai.range = 2000;
    z.ai.type = "antitank launcher";
    z.ai.use_antitank = true;
    z.ai.smoke_on_fire = true;
    z.ai.smoke_type = "rocket";
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
