/**
 * grain_mill object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import {
    add_circle_wall_circles,
    add_polyline_circles,
    add_rect_wall_circles,
} from "./building_collision.js";

export const create = register_object("grain_mill")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["grain_mill_outside", "grain_mill_inside"], AIBuilding
    );
    z.name = "grain mill";
    z.description = "A brick mill house with twin grain silos";
    z.collision_radius = 256;
    z.weight = 10000;
    z.is_building = true;
    // mill house occupies the west 38 ft of the 56x34 ft sprite.
    const mill_hw = 153.2;
    const mill_hh = 137.0;
    const mill_cx = -72.6;
    add_rect_wall_circles(z, mill_hw, mill_hh, 16, 14);
    // shift mill circles from sprite origin onto the mill house
    for (let i = 0; i < z.bounding_circles.length; i++) {
        z.bounding_circles[i][0][0] += mill_cx;
    }
    const silo_r = 65.3;
    const silo_cx = 141.9;
    add_circle_wall_circles(z, silo_cx, -63.3, silo_r, 14, Math.PI, 0.42);
    add_circle_wall_circles(z, silo_cx, 63.3, silo_r, 14, Math.PI, 0.42);
    add_polyline_circles(z, [[mill_cx + mill_hw, -14], [silo_cx - silo_r, -14]], 12);
    add_polyline_circles(z, [[mill_cx + mill_hw, 14], [silo_cx - silo_r, 14]], 12);
    return z;
});
