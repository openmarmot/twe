import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIContainer } from "../../../ai/ai_container.js";
import * as world_builder from "../../world_builder.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("german_mg_ammo_can")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["german_mg_ammo_can"], AIContainer);
    // Storage menus key off is_container. Without it the can can be carried
    // but never opened.
    z.is_container = true;
    z.is_ammo_container = true;
    z.is_large_human_pickup = true;
    z.name = "german_mg_ammo_can";
    z.description = "A German machine gun ammo can";
    z.collision_radius = 10;
    z.volume = 20;
    z.minimum_visible_scale = 0.4;
    z.rotation_angle = Number(random.randint(0, 359));
    const belts = random.randint(1, 2);
    for (let i = 0; i < belts; i++) {
        z.ai.inventory.push(world_builder.spawn_object(world, [0, 0], "mg34_belt", false));
    }
    z.ai.inventory_version = (z.ai.inventory_version ?? 0) + 1;
    return z;
});
