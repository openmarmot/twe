/**
 * barn object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_rect_wall_circles } from "./building_collision.js";

export const create = register_object("barn")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["barn_outside", "barn_inside"], AIBuilding);
    z.name = "barn";
    z.description = "A rural farm barn";
    z.collision_radius = 220;
    z.weight = 10000;
    z.is_building = true;
    add_rect_wall_circles(z, 193.5, 104.8, 18, 26);
    return z;
});
