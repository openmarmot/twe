/**
 * feldfunk_battery_charger object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIRadio } from "../../../ai/ai_radio.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("feldfunk_battery_charger")(function create(world: any, world_coords: any): any {
    void world_coords;
    // ref https://feldfunker-la7sna.com/wehrm_foto.htm
    const z: any = new WorldObject(world, ["radio_feldfunk_charger"], AIRadio);
    z.name = "Feldfunk battery charger";
    z.weight = 15;
    z.is_large_human_pickup = true;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
