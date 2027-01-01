import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import {
    add_sprite_polyline_circles,
    clear_sprite_door,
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
    // stone church, about 80 cm. west tower door is 27 px; east nave door ~24 px.
    set_wall(z, "stone", 80);
    const hw = 217.6;
    const hh = 112.9;
    const tower = 64.5;
    const west_door_lo = -53;
    const west_door_hi = -25;
    const east_door_half = 12;
    add_sprite_polyline_circles(z, [
        [-hw, -tower],
        [-hw + tower * 2, -tower],
        [-hw + tower * 2, -hh],
        [hw, -hh],
        [hw, -east_door_half],
    ], 18);
    add_sprite_polyline_circles(z, [
        [hw, east_door_half],
        [hw, hh],
        [-hw + tower * 2, hh],
        [-hw + tower * 2, tower],
        [-hw, tower],
        [-hw, west_door_hi],
    ], 18);
    add_sprite_polyline_circles(z, [
        [-hw, west_door_lo],
        [-hw, -tower],
    ], 18);
    clear_sprite_door(z, -hw, -39, 14, 10);
    clear_sprite_door(z, hw, 0, 12, 10);
    return z;
});
