/**
 *
 * british_humber_scout_car object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Humber Scout Car. British armored scout car, in service through 1945.
 * Placeholder sprite until the finished art lands. Stays in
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

export const create = register_object("british_humber_scout_car")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let b: any;

    // Humber Scout Car. Placeholder sprite; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["humber_scout_chassis"], AIVehicle);
    z.name = "Humber Scout Car";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.cramped_crew_compartment = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = false;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    py_set(z.ai.vehicle_armor, "top", [7, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [4, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [12, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [12, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [14, 30, 0]);
    py_set(z.ai.vehicle_armor, "rear", [7, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [7, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [4, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [12, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [12, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [14, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [7, 0, 0]);
    turret = world_builder.spawn_object(world, world_coords, "humber_scout_bren", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.is_gunner = true;
    role.is_radio_operator = true;
    role.turret = turret;
    role.radio = z.ai.radio;
    z.ai.vehicle_crew.push(role);
    // 100 km/h on the road, 50 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "wheeled_4x4";
    z.ai.max_speed = 729.1;
    z.ai.max_offroad_speed = 364.6;
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 60;
    // body about 3.83 m long and 1.87 m wide. radius 25 is the half-width.
    z.bounding_circles.push([[(-(38.0)), 0.0], 25]);
    z.bounding_circles.push([[(-(12.0)), 0.0], 25]);
    z.bounding_circles.push([[12.0, 0.0], 25]);
    z.bounding_circles.push([[38.0, 0.0], 25]);
    z.weight = 3417;
    z.drag_coefficient = 0.9;
    z.frontal_area = 4;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 88;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "humber_i6_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [40, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 16 Bren magazines of 30 rounds
    for (b of py_range(16).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "bren_303_magazine", false));
    }
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 1;
    z.ai.max_wheels = 4;
    z.ai.max_spare_wheels = 1;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.spare_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    return z;
});
