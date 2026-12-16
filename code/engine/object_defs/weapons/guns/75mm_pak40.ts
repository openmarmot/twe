/**
 * 75mm_pak40 object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../../../engine/world_object.js";
import { AIGun } from "../../../../ai/ai_gun.js";
import * as world_builder from "../../../../engine/world_builder.js";
import { register_object } from "../../../../engine/object_registry.js";

export const create = register_object("75mm_pak40")(function create(world: any, world_coords: any): any {
    // this is the gun, not the whole pak40 object
    const z: any = new WorldObject(world, ["mg34"], AIGun);
    z.name = "75mm_pak40";
    z.no_update = true;
    z.is_gun = true;
    z.ai.mechanical_accuracy = 1;
    z.ai.mechanical_accuracy_deg = 0.12;
    z.ai.magazine = world_builder.spawn_object(world, world_coords, "75mm_pak40_magazine", false);
    z.ai.rate_of_fire = 1;
    z.ai.reload_speed = 19;
    z.ai.range = 4000;
    z.ai.type = "cannon";
    z.ai.use_antitank = true;
    z.ai.use_antipersonnel = true;
    z.rotation_angle = 0;
    return z;
});
