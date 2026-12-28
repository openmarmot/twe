import { WorldObject } from "../../../../../engine/world_object.js";
import { AIWheel } from "../../../../../ai/ai_wheel.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("ha_go_wheel")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["volkswagen_wheel"], AIWheel);
    z.name = "Ha-Go Wheel";
    z.ai.compatible_vehicles = [
        "japanese_type_95_ha_go",
    ];
    z.ai.armor = [8, 0, 0];
    return z;
});
