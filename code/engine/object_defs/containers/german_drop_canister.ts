/**
 * german_drop_canister object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import * as random from "../../../ts_compat/random.js";
import { WorldObject } from "../../world_object.js";
import { AIContainer } from "../../../ai/ai_container.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("german_drop_canister")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["german_drop_canister"], AIContainer);
    z.is_container = true;
    z.is_large_human_pickup = true;
    z.name = "german drop canister";
    z.description = "A German airdrop canister";
    z.collision_radius = 20;
    z.rotation_angle = Number(random.randint(0, 359));
    return z;
});
