/**
 * square_building object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("square_building")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(
        world, ["square_building_outside", "square_building_inside"], AIBuilding
    );
    z.name = "square building";
    z.description = "A simple square building";
    z.collision_radius = 60;
    z.weight = 10000;
    z.is_building = true;
    return z;
});
