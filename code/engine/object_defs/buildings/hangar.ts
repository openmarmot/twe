/**
 * hangar object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("hangar")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["hangar_outside", "hangar_inside"], AIBuilding);
    z.name = "hangar";
    z.description = "A large aircraft hangar";
    z.collision_radius = 600;
    z.weight = 10000;
    z.is_building = true;
    return z;
});
