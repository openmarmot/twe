/**
 *
 * american_m3_75mm_gmc object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 75 mm Gun Motor Carriage M3. US half-track tank destroyer with the
 * 75 mm M1897A4. Placeholder sprites until the finished art lands.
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

export const create = register_object("american_m3_75mm_gmc")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // M3 75 mm GMC. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["m3_75mm_gmc_chassis"], AIVehicle);
    z.name = "M3 75mm GMC";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = true;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    // vehicle_armor is the half-track hull. passenger_compartment_armor is
    // the cab and open fighting compartment.
    py_set(z.ai.vehicle_armor, "top", [6.4, 83, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [6.4, 90, 0]);
    py_set(z.ai.vehicle_armor, "left", [6.4, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [6.4, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [6.4, 26, 0]);
    py_set(z.ai.vehicle_armor, "rear", [6.4, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [6.4, 90, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [6.4, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [6.4, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [12.7, 25, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [6.4, 0, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "m3_75mm_gmc_turret", true);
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
    role.seat_offset = [(-(8)), (-(8))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    role.seat_visible = true;
    role.seat_offset = [(-(8)), 8];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [12, (-(8))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("loader", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [12, 8];
    z.ai.vehicle_crew.push(role);
    // 72 km/h on the road, 27 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "half_track";
    z.ai.max_speed = 525.0;
    z.ai.max_offroad_speed = 196.9;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 90;
    // hull about 6.24 m long and 2.22 m wide. radius 29 is the half-width.
    z.bounding_circles.push([[(-(60.0)), 0.0], 29]);
    z.bounding_circles.push([[(-(20.0)), 0.0], 29]);
    z.bounding_circles.push([[20.0, 0.0], 29]);
    z.bounding_circles.push([[60.0, 0.0], 29]);
    z.weight = 9100;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 227;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "white_160ax_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [(-(50)), 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 59 rounds: 32 M61 APCBC and 27 M48 HE
    z.ai.ammo_rack_capacity = 59;
    for (b of py_range(32).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "75mm_m1897a4_magazine", false));
    }
    for (b of py_range(27).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "75mm_m1897a4_magazine", false);
        world_builder.load_magazine(world, temp, "M48_75");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 2;
    z.ai.max_wheels = 10;
    z.ai.max_spare_wheels = 0;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "m3_halftrack_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "m3_halftrack_wheel", false));
    for (b of py_range(4).toArray()) {
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "m3_halftrack_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "m3_halftrack_wheel", false));
    }
    return z;
});
