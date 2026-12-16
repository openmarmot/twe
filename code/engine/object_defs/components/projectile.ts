/**
 * projectile object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../../engine/world_object.js";
import { AIProjectile } from "../../../ai/ai_projectile.js";
import { register_object } from "../../../engine/object_registry.js";

export const create = register_object("projectile")(function create(world: any, world_coords: any): any {
    const z: any = new WorldObject(world, ["projectile"], AIProjectile);
    z.name = "projectile";
    z.ai.speed = 1000.0;
    z.is_projectile = true;
    z.no_save = true;
    return z;
});
