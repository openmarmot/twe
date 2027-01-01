import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import {
    add_sprite_polyline_circles,
    cut_sprite_doors,
} from "./building_collision.js";
import { set_wall } from "../../wall_materials.js";

export const create = register_object("freight_depot")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["freight_depot_outside", "freight_depot_inside"], AIBuilding
    );
    z.name = "freight depot";
    z.description = "A rail-yard freight shed with a loading dock";
    z.collision_radius = 301;
    z.weight = 10000;
    z.is_building = true;
    // brick freight shed, about 38 cm. south loading openings are 44 px.
    set_wall(z, "brick", 38);
    const hw = 257.9;
    const hh = 104.8;
    const radius = 18;
    add_sprite_polyline_circles(z, [[-hw, -hh], [hw, -hh]], radius);
    add_sprite_polyline_circles(z, [[-hw, -hh], [-hw, hh]], radius);
    add_sprite_polyline_circles(z, [[hw, -hh], [hw, hh]], radius);
    add_sprite_polyline_circles(z, [[-hw, hh], [hw, hh]], radius);
    cut_sprite_doors(z, [
        [-150, hh, 22],
        [-50, hh, 22],
        [50, hh, 22],
        [150, hh, 22],
    ], radius + 2, radius, true);
    return z;
});
