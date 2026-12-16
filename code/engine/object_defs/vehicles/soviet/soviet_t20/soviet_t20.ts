/**
 * 
 * soviet_t20 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_t20")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let passenger_positions: any;
    let passenger_rotation: any;
    let x: any;
    let b: any;

    // ref : https://en.wikipedia.org/wiki/Komsomolets_armored_tractor
    // ref : https://wiki.warthunder.com/ZiS-30
    z = new WorldObject(world, ["t20"], AIVehicle);
    z.name = "T20 Komsomolets armored tractor";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_transport = true;
    z.ai.open_top = true;
    py_set(z.ai.vehicle_armor, "top", [5, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [7, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [7, 19, 0]);
    py_set(z.ai.vehicle_armor, "right", [7, 19, 0]);
    py_set(z.ai.vehicle_armor, "front", [10, 24, 0]);
    py_set(z.ai.vehicle_armor, "rear", [7, 42, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [5, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [0, 0, 0]);
    turret = world_builder.spawn_object(world, world_coords, "t20_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = turret;
    z.ai.vehicle_crew.push(role);
    passenger_positions = [[0, (-(17))], [11, (-(17))], [24, (-(17))], [0, 17], [11, 17], [24, 17]];
    passenger_rotation = [90, 90, 90, 270, 270, 270];
    for (x of py_range(6).toArray()) {
        role = new VehicleRole("passenger", z);
        role.is_passenger = true;
        role.seat_visible = true;
        role.seat_rotation = passenger_rotation.pop();
        role.seat_offset = passenger_positions.pop();
        z.ai.vehicle_crew.push(role);
    }
    z.ai.max_speed = 367.04;
    z.ai.max_offroad_speed = 177.6;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    z.bounding_circles.push([[(-(22.0)), 0.0], 25]);
    z.bounding_circles.push([[0.0, 0.0], 25]);
    z.bounding_circles.push([[25.0, 0.0], 25]);
    z.weight = 3500;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "gaz_mm_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // turret ammo
    for (b of py_range(4).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "dtm_magazine", false));
    }
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 1;
    z.ai.max_wheels = 8;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(2).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "t20_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "t20_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "t20_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "t20_wheel", false));
    }
    return z;
});
