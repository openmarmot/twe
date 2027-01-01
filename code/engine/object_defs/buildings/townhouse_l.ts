import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import {
    add_sprite_polyline_circles,
    cut_sprite_door,
} from "./building_collision.js";
import { set_wall } from "../../wall_materials.js";

export const create = register_object("townhouse_l")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["townhouse_l_outside", "townhouse_l_inside"], AIBuilding
    );
    z.name = "L-shaped townhouse";
    z.description = "An L-shaped village townhouse";
    z.collision_radius = 243;
    z.weight = 10000;
    z.is_building = true;
    // brick townhouse, about 45 cm. west door is 13 px on the interior sprite.
    set_wall(z, "brick", 45);
    // L outline, origin at sprite center. 42x36 ft bounding box.
    const hw = 169.3;
    const hh = 145.1;
    const wing = 145.1;
    add_sprite_polyline_circles(z, [
        [-hw, -hh],
        [hw, -hh],
        [hw, -hh + wing],
        [-hw + wing, -hh + wing],
        [-hw + wing, hh],
        [-hw, hh],
        [-hw, -hh],
    ], 16);
    // west door is 15 px on the interior sprite, centered at y=35
    cut_sprite_door(z, -hw, 35, 7.5, 18, 16, false);
    return z;
});
