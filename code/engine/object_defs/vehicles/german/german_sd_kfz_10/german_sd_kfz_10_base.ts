/**
 * 
 * german_sd_kfz_10_base object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_bool, py_eq, py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_sd_kfz_10_base")(function create(world: any, world_coords: any): any {
    let z: any;
    let role: any;
    let _: any;

    // this is the base object for the sd.kfz.10 variants. It is not meant to be spawned by itself
    // ref : https://tanks-encyclopedia.com/ww2/nazi_germany/sdkfz-251_hanomag.php
    z = new WorldObject(world, ["sd_kfz_10_chassis"], AIVehicle);
    z.name = "Sd.Kfz.10";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_transport = true;
    z.ai.open_top = true;
    // driver and assistant driver positions are the same for all variants
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    role.seat_visible = true;
    role.seat_offset = [(-(18)), (-(13))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("passenger", z);
    role.is_passenger = true;
    role.seat_visible = true;
    role.seat_offset = [(-(18)), 12];
    z.ai.vehicle_crew.push(role);
    py_set(z.ai.vehicle_armor, "top", [1, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [1, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [1, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [1, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [1, 0, 0]);
    py_set(z.ai.vehicle_armor, "rear", [1, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [0.0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [0, 0, 0]);
    z.ai.max_speed = 385.9;
    z.ai.max_offroad_speed = 177.6;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    z.bounding_circles.push([[(-(51.0)), 0.0], 25]);
    z.bounding_circles.push([[(-(22.0)), 0.0], 25]);
    z.bounding_circles.push([[0.0, 0.0], 25]);
    z.bounding_circles.push([[21.0, 0.0], 25]);
    z.bounding_circles.push([[48.0, 0.0], 25]);
    z.weight = 4900;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "maybach_hl42_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    if (py_bool(py_eq(random.randint(0, 1), 1))) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "panzerfaust_60", false));
    }
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 5;
    z.ai.max_wheels = 18;
    z.ai.max_spare_wheels = 0;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    for (_ of py_range(8).toArray()) {
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    }
    return z;
});
