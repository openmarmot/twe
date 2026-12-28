import { WorldObject } from "../../../../../engine/world_object.js";
import { AIWheel } from "../../../../../ai/ai_wheel.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("sherman_wheel")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["volkswagen_wheel"], AIWheel);
    z.name = "Sherman Wheel";
    z.ai.compatible_vehicles = [
        "american_m4a3_76w_hvss",
        "american_m4a3e2_jumbo",
        "american_m26_pershing",
        "american_m18_hellcat",
        "american_m36_gmc",
        "american_m24_chaffee",
        "american_m4a1_76w",
        "american_m4a2",
        "american_m10_gmc",
        "american_m5a1_stuart",
        "american_m12_gmc",
        "american_m43_hmc",
        "american_m4a2_76w",
        "american_m22_locust",
        "american_m8_scott",
    ];
    z.ai.armor = [10, 0, 0];
    return z;
});
