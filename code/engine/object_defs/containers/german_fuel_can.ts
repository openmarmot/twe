/**
 * german_fuel_can object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIContainer } from "../../../ai/ai_container.js";
import * as world_builder from "../../world_builder.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("german_fuel_can")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["german_fuel_can"], AIContainer);
    z.is_container = true;
    z.is_large_human_pickup = true;
    z.volume = 20;
    z.name = "german_fuel_can";
    z.description = "A German military fuel canister";
    z.rotation_angle = Number(random.randint(0, 359));
    world_builder.fill_container(world, z, "gas_80_octane");
    return z;
});
