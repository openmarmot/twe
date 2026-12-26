/**
 * village_church object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_polyline_circles } from "./building_collision.js";

export const create = register_object("village_church")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["village_church_outside", "village_church_inside"], AIBuilding
    );
    z.name = "village church";
    z.description = "A small rural stone church";
    z.collision_radius = 246;
    z.weight = 10000;
    z.is_building = true;
    const hw = 217.6;
    const hh = 112.9;
    const tower = 64.5;
    add_polyline_circles(z, [
        [-hw, -tower],
        [-hw + tower * 2, -tower],
        [-hw + tower * 2, -hh],
        [hw, -hh],
        [hw, hh],
        [-hw + tower * 2, hh],
        [-hw + tower * 2, tower],
        [-hw, tower],
        [-hw, -tower],
    ], 18);
    return z;
});
