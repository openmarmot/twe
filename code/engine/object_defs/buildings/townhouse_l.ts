/**
 * townhouse_l object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_polyline_circles } from "./building_collision.js";

export const create = register_object("townhouse_l")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["townhouse_l_outside", "townhouse_l_inside"], AIBuilding
    );
    z.name = "L-shaped townhouse";
    z.description = "An L-shaped village townhouse";
    z.collision_radius = 224;
    z.weight = 10000;
    z.is_building = true;
    // L outline, origin at sprite center. 42x36 ft bounding box.
    const hw = 169.3;
    const hh = 145.1;
    const wing = 145.1;
    add_polyline_circles(z, [
        [-hw, -hh],
        [hw, -hh],
        [hw, -hh + wing],
        [-hw + wing, -hh + wing],
        [-hw + wing, hh],
        [-hw, hh],
        [-hw, -hh],
    ], 16);
    return z;
});
