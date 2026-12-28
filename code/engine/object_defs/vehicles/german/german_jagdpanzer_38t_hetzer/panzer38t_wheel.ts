import { WorldObject } from "../../../../../engine/world_object.js";
import { AIWheel } from "../../../../../ai/ai_wheel.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("panzer38t_wheel")(function create(world: any, world_coords: any): any {
    let z: any;

    z = new WorldObject(world, ["volkswagen_wheel"], AIWheel);
    z.name = "Panzer 38t Wheel";
    z.ai.compatible_vehicles = ["german_jagdpanzer_38t_hetzer", "german_flakpanzer_38t", "german_marder_iii_m"];
    z.ai.armor = [10, 0, 0];
    return z;
});
