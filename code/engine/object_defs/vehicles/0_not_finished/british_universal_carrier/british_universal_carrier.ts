/**
 *
 * british_universal_carrier object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Universal Carrier (Bren Gun Carrier). Open-top British carrier.
 * Placeholder sprites until the finished art lands. Stays in
 * 0_not_finished and is not added to squads.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("british_universal_carrier")(function create(world: any, world_coords: any): any {
    let z: any;
    let bren_turret: any;
    let role: any;
    let b: any;
    let passenger: any;

    // Universal Carrier. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["universal_carrier_chassis"], AIVehicle);
    z.name = "Universal Carrier";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_transport = true;
    z.ai.requires_afv_training = true;
    z.ai.open_top = true;
    py_set(z.ai.vehicle_armor, "top", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [7, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [8, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [8, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [11, 10, 0]);
    py_set(z.ai.vehicle_armor, "rear", [8, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [7, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [8, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [8, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [11, 10, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [8, 0, 0]);
    bren_turret = world_builder.spawn_object(world, world_coords, "universal_carrier_bren", true);
    z.ai.turrets.push(bren_turret);
    bren_turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    role.seat_visible = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.is_commander = true;
    role.turret = bren_turret;
    role.seat_visible = true;
    z.ai.vehicle_crew.push(role);
    for (b of py_range(2).toArray()) {
        passenger = new VehicleRole("passenger", z);
        passenger.is_passenger = true;
        passenger.seat_visible = true;
        z.ai.vehicle_crew.push(passenger);
    }
    // 48 km/h on the road, 25 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 350.0;
    z.ai.max_offroad_speed = 182.3;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 55;
    // hull about 3.65 m long and 2.06 m wide. radius 27 is the half-width.
    z.bounding_circles.push([[(-(32.0)), 0.0], 27]);
    z.bounding_circles.push([[(-(11.0)), 0.0], 27]);
    z.bounding_circles.push([[11.0, 0.0], 27]);
    z.bounding_circles.push([[32.0, 0.0], 27]);
    z.weight = 4000;
    z.drag_coefficient = 0.9;
    z.frontal_area = 4;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    // 91 L, stored as imperial gallons like the other petrol tanks
    py_get(z.ai.fuel_tanks, 0).volume = 20;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "ford_flathead_v8_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [40, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 25 Bren magazines of 30 rounds
    for (b of py_range(25).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "bren_303_magazine", false));
    }
    z.ai.min_wheels_per_side_front = 2;
    z.ai.min_wheels_per_side_rear = 2;
    z.ai.max_wheels = 8;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(2).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "universal_carrier_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "universal_carrier_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "universal_carrier_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "universal_carrier_wheel", false));
    }
    return z;
});
