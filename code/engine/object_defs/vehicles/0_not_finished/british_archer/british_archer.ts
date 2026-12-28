/**
 *
 * british_archer object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * SP 17-pdr, Valentine, Mk I "Archer". Rear-facing 17-pdr on a
 * Valentine chassis. Placeholder sprites until the finished art
 * lands. Stays in 0_not_finished and is not added to squads.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("british_archer")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // Archer. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["archer_chassis"], AIVehicle);
    z.name = "Archer";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = true;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    // vehicle_armor is the Valentine hull. passenger_compartment_armor is
    // the open casemate. the gun faces aft.
    py_set(z.ai.vehicle_armor, "top", [10, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [20, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [20, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [20, 20, 0]);
    py_set(z.ai.vehicle_armor, "rear", [14, 60, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [20, 12, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [20, 12, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [20, 23, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [20, 15, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "archer_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = main_turret;
    role.seat_visible = true;
    role.seat_offset = [22, (-(8))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    role.seat_visible = true;
    role.seat_offset = [26, 10];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [32, 0];
    z.ai.vehicle_crew.push(role);
    // 32 km/h on the road, 14 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 233.3;
    z.ai.max_offroad_speed = 102.1;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 90;
    // hull about 6.54 m long and 2.74 m wide. radius 36 is the half-width.
    z.bounding_circles.push([[(-(58.0)), 0.0], 36]);
    z.bounding_circles.push([[(-(19.0)), 0.0], 36]);
    z.bounding_circles.push([[19.0, 0.0], 36]);
    z.bounding_circles.push([[58.0, 0.0], 36]);
    z.weight = 16300;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 227;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "diesel");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "gmc_6_71_diesel_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [70, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 39 rounds: 23 Shot Mk.8 APCBC, 12 Shell Mk.1T HE, 4 Shot Mk.1 APDS
    z.ai.ammo_rack_capacity = 39;
    for (b of py_range(23).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "76mm_17pdr_magazine", false));
    }
    for (b of py_range(12).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "76mm_17pdr_magazine", false);
        world_builder.load_magazine(world, temp, "Shell_Mk1T_17pdr");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(4).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "76mm_17pdr_magazine", false);
        world_builder.load_magazine(world, temp, "Shot_Mk1_APDS_17pdr");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 3;
    z.ai.min_wheels_per_side_rear = 3;
    z.ai.max_wheels = 12;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(3).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "archer_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "archer_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "archer_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "archer_wheel", false));
    }
    return z;
});
