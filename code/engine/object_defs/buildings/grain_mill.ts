import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import {
    add_sprite_circle_wall_circles,
    add_sprite_polyline_circles,
    add_sprite_rect_wall_circles,
    offset_sprite_circles,
} from "./building_collision.js";
import { set_wall } from "../../wall_materials.js";

export const create = register_object("grain_mill")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["grain_mill_outside", "grain_mill_inside"], AIBuilding
    );
    z.name = "grain mill";
    z.description = "A brick mill house with twin grain silos";
    z.collision_radius = 277;
    z.weight = 10000;
    z.is_building = true;
    // brick mill house, about 45 cm. south door is 22 px on the sprite.
    set_wall(z, "brick", 45);
    // mill house occupies the west 38 ft of the 56x34 ft sprite.
    const mill_hw = 153.2;
    const mill_hh = 137.0;
    const mill_cx = -72.6;
    // south door is 22 px, centered 28 px east of the mill-house center
    add_sprite_rect_wall_circles(z, mill_hw, mill_hh, 16, 11, 28);
    offset_sprite_circles(z, mill_cx, 0);
    const silo_r = 65.3;
    const silo_cx = 141.9;
    add_sprite_circle_wall_circles(z, silo_r, 14, Math.PI, 0.42, silo_cx, -63.3);
    add_sprite_circle_wall_circles(z, silo_r, 14, Math.PI, 0.42, silo_cx, 63.3);
    add_sprite_polyline_circles(z, [[mill_cx + mill_hw, -14], [silo_cx - silo_r, -14]], 12);
    add_sprite_polyline_circles(z, [[mill_cx + mill_hw, 14], [silo_cx - silo_r, 14]], 12);
    return z;
});
