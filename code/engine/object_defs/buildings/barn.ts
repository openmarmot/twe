import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_sprite_rect_wall_circles } from "./building_collision.js";
import { set_wall } from "../../wall_materials.js";

export const create = register_object("barn")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["barn_outside", "barn_inside"], AIBuilding);
    z.name = "barn";
    z.description = "A rural farm barn";
    z.collision_radius = 234;
    z.weight = 10000;
    z.is_building = true;
    // timber barn, about 20 cm. south door is 48 px on the sprite.
    set_wall(z, "timber", 20);
    add_sprite_rect_wall_circles(z, 193.5, 104.8, 18, 24);
    return z;
});
