/**
 * ruined_factory object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_polyline_circles } from "./building_collision.js";

export const create = register_object("ruined_factory")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["ruined_factory_outside", "ruined_factory_inside"], AIBuilding
    );
    z.name = "ruined factory";
    z.description = "A shell-damaged industrial hall";
    z.collision_radius = 272;
    z.weight = 10000;
    z.is_building = true;
    const hw = 241.8;
    const hh = 145.1;
    add_polyline_circles(z, [[-hw, -hh], [hw * 0.42, -hh]], 18);
    add_polyline_circles(z, [[-hw, -hh], [-hw, hh]], 18);
    add_polyline_circles(z, [[-hw, hh], [hw * 0.18, hh]], 18);
    add_polyline_circles(z, [[hw, -hh * 0.35], [hw, hh * 0.22]], 18);
    add_polyline_circles(z, [[hw * 0.55, -hh], [hw, -hh]], 16);
    return z;
});
