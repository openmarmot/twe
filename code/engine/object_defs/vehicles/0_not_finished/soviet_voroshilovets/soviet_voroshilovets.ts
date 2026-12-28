/**
 *
 * soviet_voroshilovets object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Voroshilovets heavy tracked artillery tractor. Used to haul the
 * ML-20 and the 203 mm B-4. Placeholder sprite until the finished
 * art lands. Stays in 0_not_finished and is not added to squads.
 */

import { py_float, py_get } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_voroshilovets")(function create(world: any, world_coords: any): any {
    let z: any;
    let driver: any;
    let x: any;
    let passenger: any;
    let b: any;

    // Voroshilovets. Placeholder sprite; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    // unarmored, unarmed. 2.35 m is about 62 px.
    z = new WorldObject(world, ["voroshilovets_chassis"], AIVehicle);
    z.name = "Voroshilovets";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_transport = true;
    z.ai.requires_afv_training = false;
    z.ai.open_top = false;
    driver = new VehicleRole("driver", z);
    driver.is_driver = true;
    z.ai.vehicle_crew.push(driver);
    for (x of py_range(2).toArray()) {
        passenger = new VehicleRole("passenger", z);
        passenger.is_passenger = true;
        z.ai.vehicle_crew.push(passenger);
    }
    for (x of py_range(16).toArray()) {
        passenger = new VehicleRole("passenger", z);
        passenger.is_passenger = true;
        passenger.seat_visible = true;
        z.ai.vehicle_crew.push(passenger);
    }
    // 36.2 km/h on the road, 18 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 263.9;
    z.ai.max_offroad_speed = 131.2;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 90;
    // body about 6.22 m long and 2.35 m wide. radius 31 is the half-width.
    z.bounding_circles.push([[(-(60.0)), 0.0], 31]);
    z.bounding_circles.push([[(-(20.0)), 0.0], 31]);
    z.bounding_circles.push([[20.0, 0.0], 31]);
    z.bounding_circles.push([[60.0, 0.0], 31]);
    z.weight = 15500;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 550;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "diesel");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "v2v_diesel_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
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
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "voroshilovets_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "voroshilovets_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "voroshilovets_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "voroshilovets_wheel", false));
    }
    return z;
});
