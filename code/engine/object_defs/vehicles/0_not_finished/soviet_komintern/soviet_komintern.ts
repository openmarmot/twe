/**
 *
 * soviet_komintern object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Komintern medium tracked artillery tractor. Older heavy tractor,
 * still towing guns in 1945 in smaller numbers than the Voroshilovets.
 * Placeholder sprite until the finished art lands. Stays in
 * 0_not_finished and is not added to squads.
 */

import { py_float, py_get } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_komintern")(function create(world: any, world_coords: any): any {
    let z: any;
    let driver: any;
    let cab_passenger: any;
    let x: any;
    let passenger: any;
    let b: any;

    // Komintern. Placeholder sprite; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    // unarmored, unarmed. 2.21 m is about 58 px.
    z = new WorldObject(world, ["komintern_chassis"], AIVehicle);
    z.name = "Komintern";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_transport = true;
    z.ai.requires_afv_training = false;
    z.ai.open_top = false;
    driver = new VehicleRole("driver", z);
    driver.is_driver = true;
    z.ai.vehicle_crew.push(driver);
    cab_passenger = new VehicleRole("passenger", z);
    cab_passenger.is_passenger = true;
    z.ai.vehicle_crew.push(cab_passenger);
    for (x of py_range(12).toArray()) {
        passenger = new VehicleRole("passenger", z);
        passenger.is_passenger = true;
        passenger.seat_visible = true;
        z.ai.vehicle_crew.push(passenger);
    }
    // 30.5 km/h on the road, 14 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 222.4;
    z.ai.max_offroad_speed = 102.1;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 80;
    // body about 5.77 m long and 2.21 m wide. radius 29 is the half-width.
    z.bounding_circles.push([[(-(56.0)), 0.0], 29]);
    z.bounding_circles.push([[(-(19.0)), 0.0], 29]);
    z.bounding_circles.push([[19.0, 0.0], 29]);
    z.bounding_circles.push([[56.0, 0.0], 29]);
    z.weight = 10500;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 550;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "kin_131hp_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [70, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    z.ai.min_wheels_per_side_front = 2;
    z.ai.min_wheels_per_side_rear = 2;
    z.ai.max_wheels = 8;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(2).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "komintern_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "komintern_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "komintern_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "komintern_wheel", false));
    }
    return z;
});
