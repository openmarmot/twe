/**
 * factory_hall object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_polyline_circles } from "./building_collision.js";

export const create = register_object("factory_hall")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["factory_hall_outside", "factory_hall_inside"], AIBuilding
    );
    z.name = "factory hall";
    z.description = "A brick factory hall with a sawtooth roof";
    z.collision_radius = 324;
    z.weight = 10000;
    z.is_building = true;
    const hw = 290.2;
    const hh = 169.3;
    const door = 28;
    add_polyline_circles(z, [[-hw, -hh], [hw, -hh]], 20);
    add_polyline_circles(z, [[-hw, hh], [hw, hh]], 20);
    add_polyline_circles(z, [[-hw, -hh], [-hw, -door]], 20);
    add_polyline_circles(z, [[-hw, door], [-hw, hh]], 20);
    add_polyline_circles(z, [[hw, -hh], [hw, -door]], 20);
    add_polyline_circles(z, [[hw, door], [hw, hh]], 20);
    return z;
});
