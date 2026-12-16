/**
 * german_mg_ammo_can object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIContainer } from "../../../ai/ai_container.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("german_mg_ammo_can")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["german_mg_ammo_can"], AIContainer);
    z.is_ammo_container = true;
    z.is_large_human_pickup = true;
    z.name = "german_mg_ammo_can";
    z.description = "A German machine gun ammo can";
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
