import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import {
    add_sprite_polyline_circles,
    cut_sprite_doors,
} from "./building_collision.js";
import { set_wall } from "../../wall_materials.js";

export const create = register_object("machine_shop")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["machine_shop_outside", "machine_shop_inside"], AIBuilding
    );
    z.name = "machine shop";
    z.description = "A motor-pool repair workshop";
    z.collision_radius = 251;
    z.weight = 10000;
    z.is_building = true;
    // brick motor-pool workshop, about 32 cm. three south bays are 45 px.
    set_wall(z, "brick", 32);
    const hw = 193.5;
    const hh = 120.9;
    const radius = 18;
    add_sprite_polyline_circles(z, [[-hw, -hh], [hw, -hh]], radius);
    add_sprite_polyline_circles(z, [[-hw, -hh], [-hw, hh]], radius);
    add_sprite_polyline_circles(z, [[hw, -hh], [hw, hh]], radius);
    add_sprite_polyline_circles(z, [[-hw, hh], [hw, hh]], radius);
    cut_sprite_doors(z, [
        [-69.5, hh, 22.5],
        [0.5, hh, 22.5],
        [70.5, hh, 22.5],
    ], radius + 2, radius, true, 10);
    return z;
});
