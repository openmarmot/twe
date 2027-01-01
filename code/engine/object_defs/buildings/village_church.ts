import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import {
    add_sprite_polyline_circles,
    cut_sprite_doors,
} from "./building_collision.js";
import { set_wall } from "../../wall_materials.js";

export const create = register_object("village_church")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["village_church_outside", "village_church_inside"], AIBuilding
    );
    z.name = "village church";
    z.description = "A small rural stone church";
    z.collision_radius = 268;
    z.weight = 10000;
    z.is_building = true;
    // stone church, about 80 cm. tower south door is 24 px; east nave door 20 px.
    set_wall(z, "stone", 80);
    const hw = 217.6;
    const hh = 112.9;
    const tower = 64.5;
    const radius = 18;
    add_sprite_polyline_circles(z, [
        [-hw, -tower],
        [-hw + tower * 2, -tower],
        [-hw + tower * 2, -hh],
        [hw, -hh],
        [hw, hh],
        [-hw + tower * 2, hh],
        [-hw + tower * 2, tower],
        [-hw, tower],
        [-hw, -tower],
    ], radius);
    // West tower door sits on the south face of the tower, not the west wall.
    cut_sprite_doors(z, [[-153, tower, 12]], radius + 2, radius, true);
    cut_sprite_doors(z, [[hw, 0, 10]], radius + 2, radius, false);
    return z;
});
