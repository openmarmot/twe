/**
 * rpg43 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIThrowable } from "../../../../ai/ai_throwable.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("rpg43")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["model24"], AIThrowable);
    z.name = "rpg43";
    z.description = "A Soviet RPG-43 anti-tank grenade";
    z.minimum_visible_scale = 0.4;
    z.is_grenade = true;
    z.is_throwable = true;
    z.ai.explode_on_contact = true;
    z.ai.heat = true;
    z.ai.heat_projectile_type = "rpg43_HEAT";
    z.ai.unreliable_contact_fuse = true;
    z.ai.max_speed = 150;
    z.ai.max_flight_time = 2.0;
    z.ai.range = 310;
    z.ai.has_fuse = false;
    z.ai.fuse_max_time = 4;
    z.ai.use_antitank = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
