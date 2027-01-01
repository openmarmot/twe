import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import {
    add_sprite_polyline_circles,
    cut_sprite_doors,
} from "./building_collision.js";
import { set_wall } from "../../wall_materials.js";

export const create = register_object("factory_hall")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["factory_hall_outside", "factory_hall_inside"], AIBuilding
    );
    z.name = "factory hall";
    z.description = "A brick factory hall with a sawtooth roof";
    z.collision_radius = 360;
    z.weight = 10000;
    z.is_building = true;
    // brick factory hall, about 38 cm. east and west doors are 56 px.
    set_wall(z, "brick", 38);
    const hw = 290.2;
    const hh = 169.3;
    const radius = 20;
    add_sprite_polyline_circles(z, [[-hw, -hh], [hw, -hh]], radius);
    add_sprite_polyline_circles(z, [[-hw, hh], [hw, hh]], radius);
    add_sprite_polyline_circles(z, [[-hw, -hh], [-hw, hh]], radius);
    add_sprite_polyline_circles(z, [[hw, -hh], [hw, hh]], radius);
    cut_sprite_doors(z, [[-hw, 0, 28], [hw, 0, 28]], radius + 2, radius, false);
    return z;
});
