/**
 *
 * german_sd_kfz_250 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Sd.Kfz. 250/1 light armored half-track. Troop carrier. The simplified
 * Ausf. B hull was the one still common in 1945. Placeholder sprites
 * until the finished art lands. Stays in 0_not_finished and is not added
 * to squads. notes.txt: scale the top view by width at 8 pixels to a foot.
 */

import { py_bool, py_eq, py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_sd_kfz_250")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let passenger_positions: any;
    let passenger_rotation: any;
    let x: any;
    let b: any;

    // Sd.Kfz. 250/1. Placeholder sprites; not in squads yet.
    // notes.txt: Ausf. B troop carrier, top view scaled by width.
    z = new WorldObject(world, ["sd_kfz_250_chassis"], AIVehicle);
    z.name = "Sd.Kfz.250/1";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_transport = true;
    z.ai.open_top = true;
    py_set(z.ai.vehicle_armor, "top", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [6, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [8, 35, 0]);
    py_set(z.ai.vehicle_armor, "right", [8, 35, 0]);
    py_set(z.ai.vehicle_armor, "front", [14.5, 30, 0]);
    py_set(z.ai.vehicle_armor, "rear", [10, 10, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [6, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [8, 35, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [8, 35, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [14.5, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [10, 10, 0]);
    turret = world_builder.spawn_object(world, world_coords, "sd_kfz_250_mg34_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    // commander also mans the front pintle MG 34
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.is_commander = true;
    role.turret = turret;
    role.seat_visible = true;
    role.seat_offset = [(-(4)), 0];
    z.ai.vehicle_crew.push(role);
    passenger_positions = [[10, 8], [22, 8], [34, 8], [10, (-(8))]];
    passenger_rotation = [90, 90, 90, 270];
    for (x of py_range(4).toArray()) {
        role = new VehicleRole("passenger", z);
        role.is_passenger = true;
        role.seat_visible = true;
        role.seat_rotation = passenger_rotation.pop();
        role.seat_offset = passenger_positions.pop();
        z.ai.vehicle_crew.push(role);
    }
    // 65 km/h on the road, 25 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "half_track";
    z.ai.max_speed = 473.9;
    z.ai.max_offroad_speed = 182.3;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 80;
    // hull about 4.61 m long and 1.95 m wide. radius 26 is the half-width.
    z.bounding_circles.push([[(-(45.0)), 0.0], 26]);
    z.bounding_circles.push([[(-(15.0)), 0.0], 26]);
    z.bounding_circles.push([[15.0, 0.0], 26]);
    z.bounding_circles.push([[45.0, 0.0], 26]);
    z.weight = 5380;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 140;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "maybach_hl42_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [55, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    if (py_bool(py_eq(random.randint(0, 1), 1))) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "panzerfaust_100", false));
    }
    // ~2000 MG 34 rounds in 250-round belts
    for (b of py_range(8).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 5;
    z.ai.max_wheels = 18;
    z.ai.max_spare_wheels = 0;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    for (b of py_range(8).toArray()) {
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    }
    return z;
});
