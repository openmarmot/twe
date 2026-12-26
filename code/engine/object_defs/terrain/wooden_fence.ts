/**
 * wooden_fence object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AINone } from "../../../ai/ai_none.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("wooden_fence")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["wooden_fence"], AINone);
    z.name = "wooden fence";
    z.description = "A weathered post-and-rail farm fence";
    z.weight = 80;
    z.rotation_angle = 0;
    z.no_update = true;
    z.collision = true;
    z.collision_radius = 18;
    // Local offsets go through math_2d.get_vector_rotation, which maps
    // local +Y onto world +X at rotation 0. The sprite rail runs along
    // world +X at rotation 0, so the collision circles follow local Y.
    z.bounding_circles.push([[0.0, -42.0], 12]);
    z.bounding_circles.push([[0.0, 0.0], 12]);
    z.bounding_circles.push([[0.0, 42.0], 12]);
    return z;
});
