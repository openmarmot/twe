/**
 * ruined_house object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_polyline_circles } from "./building_collision.js";

export const create = register_object("ruined_house")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["ruined_house_outside", "ruined_house_inside"], AIBuilding
    );
    z.name = "ruined house";
    z.description = "A shell-damaged village house";
    z.collision_radius = 158;
    z.weight = 10000;
    z.is_building = true;
    const hw = 129.0;
    const hh = 88.7;
    // remaining wall runs, with gaps where the shell opened the south-east corner
    add_polyline_circles(z, [[-hw, -hh], [hw, -hh]], 14);
    add_polyline_circles(z, [[-hw, -hh], [-hw, hh]], 14);
    add_polyline_circles(z, [[-hw, hh], [hw * 0.15, hh]], 14);
    add_polyline_circles(z, [[hw, -hh], [hw, -hh * 0.15]], 14);
    return z;
});
