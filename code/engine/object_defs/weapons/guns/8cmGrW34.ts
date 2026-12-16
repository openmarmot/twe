/**
 * 8cmGrW34 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("8cmGrW34")(function create(world: any, world_coords: any): any {
    // ref : https://en.wikipedia.org/wiki/8_cm_Granatwerfer_34
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "8cm Granatwerfer 34";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 10;
    z.ai.mechanical_accuracy_deg = 0.30;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "GrW34_magazine", false);
    z.ai.rate_of_fire = 1;
    z.ai.range = 4000;
    z.ai.indirect_range = 4500;
    // historical min ~60m; use a game-scale floor so AI doesn't try to fire under it
    z.ai.minimum_range = 400;
    z.ai.type = "cannon";
    z.ai.use_antitank = false;
    z.ai.use_antipersonnel = true;
    z.ai.direct_fire = false;
    z.ai.indirect_fire = true;
    z.ai.indirect_fire_mode = true;
    z.rotation_angle = 0;
    return z;
});
