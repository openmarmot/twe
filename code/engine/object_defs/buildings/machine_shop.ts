/**
 * machine_shop object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_polyline_circles } from "./building_collision.js";

export const create = register_object("machine_shop")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["machine_shop_outside", "machine_shop_inside"], AIBuilding
    );
    z.name = "machine shop";
    z.description = "A motor-pool repair workshop";
    z.collision_radius = 224;
    z.weight = 10000;
    z.is_building = true;
    const hw = 193.5;
    const hh = 120.9;
    add_polyline_circles(z, [[-hw, -hh], [hw, -hh]], 18);
    add_polyline_circles(z, [[-hw, -hh], [-hw, hh]], 18);
    add_polyline_circles(z, [[hw, -hh], [hw, hh]], 18);
    // three vehicle bays on the south wall
    add_polyline_circles(z, [[-hw, hh], [-122, hh]], 18);
    add_polyline_circles(z, [[-70, hh], [-26, hh]], 18);
    add_polyline_circles(z, [[26, hh], [70, hh]], 18);
    add_polyline_circles(z, [[122, hh], [hw, hh]], 18);
    return z;
});
