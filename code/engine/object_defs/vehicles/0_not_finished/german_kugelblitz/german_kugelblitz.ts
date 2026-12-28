/**
 *
 * german_kugelblitz object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Flakpanzer IV Kugelblitz. Closed spherical turret with twin 3 cm
 * MK 103/38 guns on a Panzer IV hull. Placeholder sprites until the
 * finished art lands. Stays in 0_not_finished and is not added to
 * squads. notes.txt: scale the top view by width at 8 pixels to a foot.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_kugelblitz")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let mg_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // Flakpanzer IV Kugelblitz. Placeholder sprites; not in squads yet.
    z = new WorldObject(world, ["kugelblitz_chassis"], AIVehicle);
    z.name = "Flakpanzer IV Kugelblitz";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = false;
    py_set(z.ai.vehicle_armor, "top", [12, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [30, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [30, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [80, 12, 0]);
    py_set(z.ai.vehicle_armor, "rear", [20, 10, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [12, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [30, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [30, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [80, 12, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [20, 10, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "kugelblitz_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    mg_turret = world_builder.spawn_object(world, world_coords, "kugelblitz_hull_mg", true);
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
    // 38 km/h on the road, 20 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 277.1;
    z.ai.max_offroad_speed = 145.8;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    // hull about 5.92 m long and 2.95 m wide. radius 39 is the half-width.
    z.bounding_circles.push([[(-(52.0)), 0.0], 39]);
    z.bounding_circles.push([[(-(17.0)), 0.0], 39]);
    z.bounding_circles.push([[17.0, 0.0], 39]);
    z.bounding_circles.push([[52.0, 0.0], 39]);
    z.weight = 23000;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 470;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "maybach_hl120_trm_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 900 MG 34 rounds in 250-round belts
    for (b of py_range(4).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    // 1,200 rounds: 4 APCR and 8 HE-I 100-round belts
    z.ai.ammo_rack_capacity = 12;
    for (b of py_range(4).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "30mm_mk103_belt", false));
    }
    for (b of py_range(8).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "30mm_mk103_belt", false);
        world_builder.load_magazine(world, temp, "MGeschoss_30_MK103");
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
