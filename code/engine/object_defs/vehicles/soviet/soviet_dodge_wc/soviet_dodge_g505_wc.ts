/**
 * 
 * soviet_dodge_g505_wc object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_float, py_get } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_dodge_g505_wc")(function create(world: any, world_coords: any): any {
    let z: any;
    let driver: any;
    let x: any;
    let passenger: any;

    // note! at the moment this is meant to represent a 6x6 american truck
    // ref : https://truck-encyclopedia.com/ww2/us/Dodge-WC-3-4-tons-series.php
    // ref : https://truck-encyclopedia.com/ww2/us/dodge-WC-62-63-6x6.php
    z = new WorldObject(world, ["dodge_g505_wc"], AIVehicle);
    z.name = "Dodge G505 WC Truck";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_transport = true;
    driver = new VehicleRole("driver", z);
    driver.is_driver = true;
    z.ai.vehicle_crew.push(driver);
    for (x of py_range(10).toArray()) {
        passenger = new VehicleRole("passenger", z);
        passenger.is_passenger = true;
        z.ai.vehicle_crew.push(passenger);
    }
    z.ai.max_speed = 651.2;
    z.ai.max_offroad_speed = 177.6;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    z.bounding_circles.push([[(-(32.0)), 0.0], 25]);
    z.bounding_circles.push([[(-(8.0)), 0.0], 25]);
    z.bounding_circles.push([[10.0, 0.0], 25]);
    z.bounding_circles.push([[35.0, 0.0], 25]);
    // WC-62/63 6x6 curb weight. 2380 was the 3/4-ton WC-51
    z.weight = 3330;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "chrysler_flathead_straight_6_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 1;
    z.ai.max_wheels = 6;
    z.ai.max_spare_wheels = 0;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "g505_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "g505_wheel", false));
    z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "g505_wheel", false));
    z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "g505_wheel", false));
    z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "g505_wheel", false));
    z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "g505_wheel", false));
    return z;
});
