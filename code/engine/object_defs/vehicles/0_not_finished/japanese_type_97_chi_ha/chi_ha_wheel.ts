import { WorldObject } from "../../../../../engine/world_object.js";
import { AIWheel } from "../../../../../ai/ai_wheel.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("chi_ha_wheel")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["volkswagen_wheel"], AIWheel);
    z.name = "Chi-Ha Wheel";
    z.ai.compatible_vehicles = [
        "japanese_type_97_chi_ha",
        "japanese_type_97_shinhoto_chi_ha",
    ];
    z.ai.armor = [10, 0, 0];
    return z;
});
