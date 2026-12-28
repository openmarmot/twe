/**
 *
 * british_sexton object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Sexton. 25-pdr on the Ram chassis. Standard British and Canadian
 * self-propelled gun of 1944-45. Placeholder sprites until the finished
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

export const create = register_object("british_sexton")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let aa_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // Sexton. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["sexton_chassis"], AIVehicle);
    z.name = "Sexton";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = true;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    // vehicle_armor is the lower hull. passenger_compartment_armor is the
    // open-top superstructure.
    py_set(z.ai.vehicle_armor, "top", [19, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [19, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [38, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [38, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [51, 0, 0]);
    py_set(z.ai.vehicle_armor, "rear", [25, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [19, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [13, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [13, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [25, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [13, 0, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "sexton_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    aa_turret = world_builder.spawn_object(world, world_coords, "sexton_aa_mg", true);
    z.ai.turrets.push(aa_turret);
    aa_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = main_turret;
    role.seat_visible = true;
    role.seat_offset = [(-(8)), (-(10))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gun_layer", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [(-(4)), 8];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("loader", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [16, (-(10))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.is_gunner = true;
    role.turret = aa_turret;
    role.seat_visible = true;
    role.seat_offset = [10, 12];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("radio_operator", z);
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    role.seat_visible = true;
    role.seat_offset = [18, 10];
    z.ai.vehicle_crew.push(role);
    // 40 km/h on the road, 26 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 291.6;
    z.ai.max_offroad_speed = 189.6;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 90;
    // hull about 6.12 m long and 2.72 m wide. radius 36 is the half-width.
    z.bounding_circles.push([[(-(60.0)), 0.0], 36]);
    z.bounding_circles.push([[(-(20.0)), 0.0], 36]);
    z.bounding_circles.push([[20.0, 0.0], 36]);
    z.bounding_circles.push([[60.0, 0.0], 36]);
    z.weight = 25500;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 662;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "continental_r975_c4_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 12 Bren magazines of 30 rounds
    for (b of py_range(12).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "bren_303_magazine", false));
    }
    // 105 rounds: 87 HE and 18 AP
    z.ai.ammo_rack_capacity = 105;
    for (b of py_range(87).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "88mm_25pdr_magazine", false));
    }
    for (b of py_range(18).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "88mm_25pdr_magazine", false);
        world_builder.load_magazine(world, temp, "AP_88_25pdr");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 3;
    z.ai.min_wheels_per_side_rear = 3;
    z.ai.max_wheels = 12;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(3).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "sexton_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "sexton_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "sexton_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "sexton_wheel", false));
    }
    return z;
});
