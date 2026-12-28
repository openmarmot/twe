/**
 *
 * german_maus object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Panzerkampfwagen VIII Maus. Placeholder sprites until the finished
 * art lands. Stays in 0_not_finished and is not added to squads.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_maus")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let mg_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // Panzerkampfwagen VIII Maus. Placeholder sprites; not in squads yet.
    // scale by width, 8 pixels to a foot. hull 3.67 m is about 96 px.
    z = new WorldObject(world, ["maus_chassis"], AIVehicle);
    z.name = "Panzerkampfwagen VIII Maus";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = false;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    py_set(z.ai.vehicle_armor, "top", [80, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [50, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [180, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [180, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [200, 55, 0]);
    py_set(z.ai.vehicle_armor, "rear", [160, 35, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [80, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [50, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [180, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [180, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [200, 55, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [160, 35, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "maus_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    mg_turret = world_builder.spawn_object(world, world_coords, "maus_hull_mg", true);
    z.ai.turrets.push(mg_turret);
    mg_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = main_turret;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("radio_operator", z);
    role.is_gunner = true;
    role.turret = mg_turret;
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    z.ai.vehicle_crew.push(role);
    // 20 km/h on the road, 10 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 145.8;
    z.ai.max_offroad_speed = 72.9;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 130;
    // hull about 9.03 m long and 3.67 m wide. radius 48 is the half-width.
    z.bounding_circles.push([[(-(90.0)), 0.0], 48]);
    z.bounding_circles.push([[(-(30.0)), 0.0], 48]);
    z.bounding_circles.push([[30.0, 0.0], 48]);
    z.bounding_circles.push([[90.0, 0.0], 48]);
    z.weight = 188000;
    z.drag_coefficient = 0.9;
    z.frontal_area = 8;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 2700;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "diesel");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "daimler_benz_mb517_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [95, 12];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 1000 MG 34 rounds in 250-round belts
    for (b of py_range(4).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    // 68 rounds of 12.8 cm and 100 rounds of 7.5 cm
    z.ai.ammo_rack_capacity = 168;
    for (b of py_range(36).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "128mm_pak44_l55_magazine", false));
    }
    for (b of py_range(32).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "128mm_pak44_l55_magazine", false);
        world_builder.load_magazine(world, temp, "Sprgr_128_L55");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(60).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "75mm_kwk37_l24_magazine", false);
        world_builder.load_magazine(world, temp, "Sprgr_34_75_L24");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(40).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "75mm_kwk37_l24_magazine", false);
        world_builder.load_magazine(world, temp, "HL_Gr_38C_L24");
        z.ai.ammo_rack.push(temp);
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
