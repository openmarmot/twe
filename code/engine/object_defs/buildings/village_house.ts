import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_sprite_rect_wall_circles } from "./building_collision.js";
import { set_wall } from "../../wall_materials.js";

export const create = register_object("village_house")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["village_house_outside", "village_house_inside"], AIBuilding
    );
    z.name = "village house";
    z.description = "A clay-tile village house";
    z.collision_radius = 176;
    z.weight = 10000;
    z.is_building = true;
    // brick village house, about 38 cm. south door is 24 px on the sprite.
    set_wall(z, "brick", 38);
    add_sprite_rect_wall_circles(z, 137.0, 88.7, 16, 12);
    return z;
});
