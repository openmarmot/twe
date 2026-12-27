/**
 * hangar object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_rect_wall_circles } from "./building_collision.js";

export const create = register_object("hangar")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["hangar_outside", "hangar_inside"], AIBuilding);
    z.name = "hangar";
    z.description = "A large aircraft hangar";
    // Opaque sprite is about 390 x 236 from the center. 460 covers the
    // half-diagonal so in_building and broadphase still include the corners.
    z.collision_radius = 460;
    z.weight = 10000;
    z.is_building = true;
    add_rect_wall_circles(z, 390, 236, 22, 0);
    return z;
});
