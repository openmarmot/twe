/**
 *
 * german_bergepanther object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Bergepanther (Sd.Kfz. 179). Panther recovery vehicle.
 * Placeholder sprites until the finished art lands.
 * Stays in 0_not_finished and is not added to squads.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_bergepanther")(function create(world: any, world_coords: any): any {
    let z: any;
    let mg_turret: any;
    let role: any;
    let b: any;

    // Bergepanther, Sd.Kfz. 179. Placeholder sprites; not in squads yet.
    // notes.txt: 1944-45 recovery vehicle. the drawing has no 2 cm gun,
    // so the armament is the hull MG 34.
    // scale by width, 8 pixels to a foot. hull 3.27 m is about 86 px.
    z = new WorldObject(world, ["bergepanther_chassis"], AIVehicle);
    z.name = "Bergepanther";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.open_top = true;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    // vehicle_armor is the hull. passenger_compartment_armor is the
    // open-top recovery compartment.
    py_set(z.ai.vehicle_armor, "top", [16, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [20, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [40, 30, 0]);
    py_set(z.ai.vehicle_armor, "right", [40, 30, 0]);
    py_set(z.ai.vehicle_armor, "front", [80, 55, 0]);
    py_set(z.ai.vehicle_armor, "rear", [40, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [20, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [40, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [40, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [80, 55, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [40, 30, 0]);
    mg_turret = world_builder.spawn_object(world, world_coords, "bergepanther_hull_mg", true);
    z.ai.turrets.push(mg_turret);
    mg_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("radio_operator", z);
    role.is_gunner = true;
    role.turret = mg_turret;
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.seat_visible = true;
    role.seat_offset = [8, 0];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [28, (-(12))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [28, 12];
    z.ai.vehicle_crew.push(role);
    // 46 km/h on the road, 24 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 335.4;
    z.ai.max_offroad_speed = 175.0;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    // hull about 6.87 m long and 3.27 m wide. radius 43 is the half-width.
    z.bounding_circles.push([[(-(54.0)), 0.0], 43]);
    z.bounding_circles.push([[(-(18.0)), 0.0], 43]);
    z.bounding_circles.push([[18.0, 0.0], 43]);
    z.bounding_circles.push([[54.0, 0.0], 43]);
    z.weight = 43000;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 730;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "maybach_hl230_p45_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [70, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // hull MG 34 belts
    for (b of py_range(8).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    z.ai.min_wheels_per_side_front = 3;
    z.ai.min_wheels_per_side_rear = 3;
    z.ai.max_wheels = 16;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(4).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "panzeriv_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "panzeriv_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "panzeriv_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "panzeriv_wheel", false));
    }
    return z;
});
