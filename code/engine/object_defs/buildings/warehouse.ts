/**
 * warehouse object definition
 *
 * repo : https://github.com/openmarmot/twe
 */

import { WorldObject } from "../../world_object.js";
import { AIBuilding } from "../../../ai/ai_building.js";
import { register_object } from "../../object_registry.js";

export const create = register_object("warehouse")(function create(world: any, world_coords: any): any {
    void world_coords;
    const z: any = new WorldObject(world, ["warehouse-outside", "warehouse-inside"], AIBuilding);
    z.name = "warehouse";
    z.description = "A large industrial warehouse";
    z.collision_radius = 200;
    z.weight = 10000;
    z.is_building = true;
    z.bounding_circles.push([[-83.0, -269.0], 100]);
    z.bounding_circles.push([[104.0, -269.0], 100]);
    z.bounding_circles.push([[-83.84615384615384, 286.9230769230769], 100]);
    z.bounding_circles.push([[-75.38461538461539, 96.92307692307692], 100]);
    z.bounding_circles.push([[-83.84615384615384, -90.76923076923076], 100]);
    z.bounding_circles.push([[108.46153846153845, -150.0], 100]);
    z.bounding_circles.push([[-70.76923076923077, 2.3076923076923075], 100]);
    z.bounding_circles.push([[-80.0, 178.46153846153845], 100]);
    z.bounding_circles.push([[-163.07692307692307, -342.3076923076923], 25]);
    z.bounding_circles.push([[7.692307692307692, -348.46153846153845], 25]);
    z.bounding_circles.push([[174.6153846153846, -350.7692307692308], 25]);
    z.bounding_circles.push([[174.6153846153846, -83.07692307692308], 25]);
    z.bounding_circles.push([[24.615384615384613, -88.46153846153845], 25]);
    z.bounding_circles.push([[-163.07692307692307, -174.6153846153846], 25]);
    z.bounding_circles.push([[-18.46153846153846, 357.6923076923077], 25]);
    z.bounding_circles.push([[-152.3076923076923, 358.46153846153845], 25]);
    return z;
});
