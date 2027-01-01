import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_sprite_polyline_circles } from "./building_collision.js";
import { set_wall } from "../../wall_materials.js";

export const create = register_object("ruined_house")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["ruined_house_outside", "ruined_house_inside"], AIBuilding
    );
    z.name = "ruined house";
    z.description = "A shell-damaged village house";
    z.collision_radius = 175;
    z.weight = 10000;
    z.is_building = true;
    // ruin keeps the original brick village-house walls, about 38 cm
    set_wall(z, "brick", 38);
    const hw = 129.0;
    const hh = 88.7;
    // remaining wall runs, with gaps where the shell opened the south-east corner
    add_sprite_polyline_circles(z, [[-hw, -hh], [hw, -hh]], 14);
    add_sprite_polyline_circles(z, [[-hw, -hh], [-hw, hh]], 14);
    add_sprite_polyline_circles(z, [[-hw, hh], [hw * 0.15, hh]], 14);
    add_sprite_polyline_circles(z, [[hw, -hh], [hw, -hh * 0.15]], 14);
    return z;
});
