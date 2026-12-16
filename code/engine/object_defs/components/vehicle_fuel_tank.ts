/**
 * vehicle_fuel_tank object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIContainer } from "../../../ai/ai_container.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("vehicle_fuel_tank")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["vehicle_fuel_tank"], AIContainer);
    z.is_container = true;
    z.volume = 20;
    z.name = "vehicle_fuel_tank";
    z.world_builder_identity = "vehicle_fuel_tank";
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
