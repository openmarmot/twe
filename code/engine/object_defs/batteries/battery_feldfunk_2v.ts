/**
 * battery_feldfunk_2v object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIBattery } from "../../../ai/ai_battery.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("battery_feldfunk_2v")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["battery_vehicle_6v"], AIBattery);
    z.name = "Feldfunk 2V battery";
    z.weight = 3;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
