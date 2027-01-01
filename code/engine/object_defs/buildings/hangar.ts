import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";
import { add_sprite_rect_wall_circles } from "./building_collision.js";
import { set_wall } from "../../wall_materials.js";

export const create = register_object("hangar")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["hangar_outside", "hangar_inside"], AIBuilding);
    z.name = "hangar";
    z.description = "A large aircraft hangar";
    // Opaque sprite is about 390 x 236 from the center. 472 covers every
    // wall circle, including the corners, so projectile broadphase stays honest.
    z.collision_radius = 472;
    z.weight = 10000;
    z.is_building = true;
    // concrete aircraft hangar, about 30 cm. roof sprite has no open door.
    set_wall(z, "concrete", 30);
    add_sprite_rect_wall_circles(z, 390, 236, 22, 0);
    return z;
});
