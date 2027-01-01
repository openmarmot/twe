import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_sprite_rect_wall_circles } from "./building_collision.js";
import { set_wall } from "../../wall_materials.js";

export const create = register_object("wooden_cottage")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["wooden_cottage_outside", "wooden_cottage_inside"], AIBuilding
    );
    z.name = "wooden cottage";
    z.description = "A rural timber cottage";
    z.collision_radius = 132;
    z.weight = 10000;
    z.is_building = true;
    // log/timber cottage, about 18 cm. south door is 20 px on the sprite.
    set_wall(z, "timber", 18);
    add_sprite_rect_wall_circles(z, 96.7, 72.5, 14, 10);
    return z;
});
