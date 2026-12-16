/**
 * nahverteidigungswaffe object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../../ts_compat/random.js";
import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("nahverteidigungswaffe")(function create(world: any, world_coords: any): any {
    // this is the late war german smoke/he mortar device (close defense)
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "Nahverteidigungswaffe";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 15;
    z.ai.magazine = world_builder.spawn_object(
        world, world_coords, "kampfpistole_magazine", false
    );
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 5;
    z.ai.range = 250;
    z.ai.type = "pistol";
    z.ai.use_antitank = false;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
