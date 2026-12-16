/**
 * 
 * soviet_gaz_61 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_bool, py_eq, py_float, py_get } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_gaz_61")(function create(world: any, world_coords: any): any {
    let z: any;
    let driver: any;
    let x: any;
    let passenger: any;

    z = new WorldObject(world, ["gaz_61"], AIVehicle);
    z.name = "GAZ 61";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_transport = true;
    z.ai.max_speed = 592;
    driver = new VehicleRole("driver", z);
    driver.is_driver = true;
    z.ai.vehicle_crew.push(driver);
    for (x of py_range(3).toArray()) {
        passenger = new VehicleRole("passenger", z);
        passenger.is_passenger = true;
        z.ai.vehicle_crew.push(passenger);
    }
    z.ai.max_offroad_speed = 177.6;
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 50;
    z.bounding_circles.push([[(-(29.0)), 0.0], 20]);
    z.bounding_circles.push([[(-(8.0)), 0.0], 20]);
    z.bounding_circles.push([[7.0, 0.0], 20]);
    z.bounding_circles.push([[29.0, 0.0], 20]);
    z.weight = 1540;
    z.drag_coefficient = 0.8;
    z.frontal_area = 3;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 60;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "gaz_11_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [65, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 1;
    z.ai.max_wheels = 4;
    z.ai.max_spare_wheels = 1;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.spare_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    if (py_bool(py_eq(random.randint(0, 3), 1))) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "vodka", false));
        z.add_inventory(world_builder.spawn_object(world, world_coords, "vodka", false));
        z.add_inventory(world_builder.spawn_object(world, world_coords, "pickle_jar", false));
    }
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_german_military_equipment, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    return z;
});
