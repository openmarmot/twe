/**
 * radio_feldfu_b object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIRadio } from "../../../ai/ai_radio.js";
import * as world_builder from "../../world_builder.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("radio_feldfu_b")(function create(world: any, world_coords: any): any {
    // ref https://feldfunker-la7sna.com/wehrm_foto.htm
    const z: any = new WorldObject(world, ["radio_feldfunk"], AIRadio);
    z.name = "Feldfunk.b";
    z.is_radio = true;
    z.weight = 15;
    z.is_large_human_pickup = true;
    // wartime Feldfunk.b was about 90.57-109.45 MHz. the game stores a channel index
    z.ai.frequency_range = [0, 10];
    z.ai.battery = world_builder.spawn_object(world, world_coords, "battery_feldfunk_2v", false);
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
