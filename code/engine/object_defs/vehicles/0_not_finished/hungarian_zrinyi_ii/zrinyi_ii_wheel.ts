import { WorldObject } from "../../../../../engine/world_object.js";
import { AIWheel } from "../../../../../ai/ai_wheel.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("zrinyi_ii_wheel")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["volkswagen_wheel"], AIWheel);
    z.name = "Zrínyi II Wheel";
    z.ai.compatible_vehicles = [
        "hungarian_zrinyi_ii",
    ];
    z.ai.armor = [10, 0, 0];
    return z;
});
