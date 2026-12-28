import { WorldObject } from "../../../../../engine/world_object.js";
import { AIWheel } from "../../../../../ai/ai_wheel.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("cromwell_wheel")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["volkswagen_wheel"], AIWheel);
    z.name = "Cromwell Wheel";
    z.ai.compatible_vehicles = [
        "british_cromwell_iv",
    ];
    z.ai.armor = [10, 0, 0];
    return z;
});
