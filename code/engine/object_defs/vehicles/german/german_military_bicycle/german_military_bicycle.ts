/**
 * 
 * german_military_bicycle object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_bool, py_eq, py_float } from "../../../../../ts_compat/py_runtime.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_military_bicycle")(function create(world: any, world_coords: any): any {
    let z: any;
    let role: any;

    z = new WorldObject(world, ["german_military_bicycle"], AIVehicle);
    z.name = "german_military_bicycle";
    z.is_vehicle = true;
    z.ai.is_transport = true;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    role.seat_visible = true;
    z.ai.vehicle_crew.push(role);
    z.ai.open_top = true;
    z.ai.max_speed = 177.6;
    z.ai.max_offroad_speed = 142.08;
    z.ai.rotation_speed = 50.0;
    z.collision_radius = 50;
    z.bounding_circles.push([[(-(12.0)), 0.0], 10]);
    z.bounding_circles.push([[0.0, 0.0], 10]);
    z.bounding_circles.push([[12.0, 0.0], 10]);
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "bicycle_pedals", false));
    z.weight = 13;
    z.drag_coefficient = 0.8;
    z.frontal_area = 3;
    z.rotation_angle = py_float(random.randint(0, 359));
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 0;
    z.ai.max_wheels = 4;
    z.ai.max_spare_wheels = 0;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "bicycle_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "bicycle_wheel", false));
    if (py_bool(py_eq(random.randint(0, 1), 1))) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "panzerfaust_60", false));
    }
    if (py_bool(py_eq(random.randint(0, 1), 1))) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    return z;
});
