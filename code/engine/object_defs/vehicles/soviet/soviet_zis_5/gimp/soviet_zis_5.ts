/**
 * 
 * soviet_zis_5 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_bool, py_eq, py_float, py_get, py_set } from "../../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../../engine/object_registry.js";

export const create = register_object("soviet_zis_5")(function create(world: any, world_coords: any): any {
    let z: any;
    let role: any;
    let passenger_positions: any;
    let x: any;

    // ref : https://tanks-encyclopedia.com/ww2/nazi_germany/sdkfz-251_hanomag.php
    z = new WorldObject(world, ["zis_5"], AIVehicle);
    z.name = "Zis 5 Truck";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_transport = true;
    z.ai.open_top = true;
    // driver and assistant driver positions are the same for all variants
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("passenger", z);
    z.ai.vehicle_crew.push(role);
    passenger_positions = [[2.0, (-(22.0))], [20.0, (-(22.0))], [40.0, (-(22.0))], [61.0, (-(22.0))], [21.0, 0.0], [40.0, 19.0], [20.0, 19.0], [0.0, 19.0], [1.0, (-(1.0))], [62.0, 0.0], [61.0, 20.0], [40.0, 0.0]];
    for (x of py_range(12).toArray()) {
        role = new VehicleRole("passenger", z);
        role.is_passenger = true;
        role.seat_visible = true;
        role.seat_offset = passenger_positions.pop();
        z.ai.vehicle_crew.push(role);
    }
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
    z.bounding_circles.push([[(-(61.0)), 0.0], 25]);
    z.bounding_circles.push([[(-(35.0)), 0.0], 25]);
    z.bounding_circles.push([[(-(12.0)), 0.0], 25]);
    z.bounding_circles.push([[18.0, 0.0], 30]);
    z.bounding_circles.push([[54.0, 0.0], 30]);
    z.weight = 3100;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "zis_5_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    if (py_bool(py_eq(random.randint(0, 1), 1))) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "tt33", false));
    }
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 1;
    z.ai.max_wheels = 4;
    z.ai.max_spare_wheels = 0;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    return z;
});
