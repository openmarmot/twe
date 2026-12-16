/**
 * battery_vehicle_24v object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIBattery } from "../../../ai/ai_battery.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("battery_vehicle_24v")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["battery_vehicle_6v"], AIBattery);
    z.name = "battery_vehicle_24v";
    z.weight = 25;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
