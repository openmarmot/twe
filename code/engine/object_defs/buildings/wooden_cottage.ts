/**
 * wooden_cottage object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_rect_wall_circles } from "./building_collision.js";

export const create = register_object("wooden_cottage")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["wooden_cottage_outside", "wooden_cottage_inside"], AIBuilding
    );
    z.name = "wooden cottage";
    z.description = "A rural timber cottage";
    z.collision_radius = 122;
    z.weight = 10000;
    z.is_building = true;
    add_rect_wall_circles(z, 96.7, 72.5, 14, 12);
    return z;
});
