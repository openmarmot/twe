import { WorldObject } from "../../../../../engine/world_object.js";
import { AIWheel } from "../../../../../ai/ai_wheel.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("l6_40_wheel")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["volkswagen_wheel"], AIWheel);
    z.name = "L6/40 Wheel";
    z.ai.compatible_vehicles = [
        "italian_l6_40",
    ];
    z.ai.armor = [8, 0, 0];
    return z;
});
