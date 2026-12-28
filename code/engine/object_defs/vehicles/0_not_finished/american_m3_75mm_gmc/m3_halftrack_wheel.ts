import { WorldObject } from "../../../../../engine/world_object.js";
import { AIWheel } from "../../../../../ai/ai_wheel.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("m3_halftrack_wheel")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["volkswagen_wheel"], AIWheel);
    z.name = "M3 Half-track Wheel";
    z.ai.compatible_vehicles = [
        "american_m3_75mm_gmc",
    ];
    z.ai.armor = [6.4, 0, 0];
    return z;
});
