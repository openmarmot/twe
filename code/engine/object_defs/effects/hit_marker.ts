/**
 * hit_marker object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIHitMarker } from "../../../ai/ai_hit_marker.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("hit_marker")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["hit_green", "hit_orange"], AIHitMarker);
    z.name = "Hit marker";
    z.minimum_visible_scale = 0.2;
    z.is_hit_marker = true;
    return z;
});
