/**
 *
 * german_opel_blitz_ambulance object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Opel Blitz 3.6-36S ambulance. Placeholder sprite until the finished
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

export const create = register_object("german_opel_blitz_ambulance")(function create(world: any, world_coords: any): any {
    let z: any;
    let driver: any;
    let medic: any;
    let x: any;
    let passenger: any;

    // Opel Blitz 3.6-36S ambulance. Placeholder sprite; not in squads yet.
    // notes.txt: enclosed ambulance body, scale the top view by width.
    // unarmored, unarmed. 2.26 m is about 59 px.
    z = new WorldObject(world, ["opel_blitz_ambulance_chassis"], AIVehicle);
    z.name = "Opel Blitz Ambulance";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_transport = true;
    z.ai.requires_afv_training = false;
    z.ai.open_top = false;
    driver = new VehicleRole("driver", z);
    driver.is_driver = true;
    z.ai.vehicle_crew.push(driver);
    medic = new VehicleRole("passenger", z);
    medic.is_passenger = true;
    z.ai.vehicle_crew.push(medic);
    for (x of py_range(6).toArray()) {
        passenger = new VehicleRole("passenger", z);
        passenger.is_passenger = true;
        z.ai.vehicle_crew.push(passenger);
    }
    // 80 km/h on the road, 22 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "wheeled_4x2";
    z.ai.max_speed = 583.3;
    z.ai.max_offroad_speed = 160.4;
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 80;
    // body about 6.05 m long and 2.26 m wide. radius 30 is the half-width.
    z.bounding_circles.push([[(-(60.0)), 0.0], 30]);
    z.bounding_circles.push([[(-(20.0)), 0.0], 30]);
    z.bounding_circles.push([[20.0, 0.0], 30]);
    z.bounding_circles.push([[60.0, 0.0], 30]);
    z.weight = 4800;
    z.drag_coefficient = 0.8;
    z.frontal_area = 4;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 82;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "opel_blitz_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [70, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 1;
    z.ai.max_wheels = 4;
    z.ai.max_spare_wheels = 1;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.spare_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_officer_first_aid_kit", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    return z;
});
