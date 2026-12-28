/**
 *
 * italian_l6_40 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Carro Armato L6/40. Italian light tank. Germany kept some in Italy
 * and the Balkans into 1945. Placeholder sprites until the finished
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

export const create = register_object("italian_l6_40")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // L6/40. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["l6_40_chassis"], AIVehicle);
    z.name = "Carro Armato L6/40";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = false;
    py_set(z.ai.vehicle_armor, "top", [6, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [30, 5, 0]);
    py_set(z.ai.vehicle_armor, "rear", [15, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [6, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [15, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [15, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [30, 5, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [15, 0, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "l6_40_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    // commander also guns, loads, and mans the coaxial Breda 38
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.is_gunner = true;
    role.is_assistant_gunner = true;
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    role.turret = main_turret;
    z.ai.vehicle_crew.push(role);
    // 42 km/h on the road, 22 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 306.2;
    z.ai.max_offroad_speed = 160.4;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 70;
    // hull about 3.78 m long and 1.92 m wide. radius 25 is the half-width.
    z.bounding_circles.push([[(-(37.0)), 0.0], 25]);
    z.bounding_circles.push([[(-(12.0)), 0.0], 25]);
    z.bounding_circles.push([[12.0, 0.0], 25]);
    z.bounding_circles.push([[37.0, 0.0], 25]);
    z.weight = 6800;
    z.drag_coefficient = 0.9;
    z.frontal_area = 4;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 180;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "fiat_spa_18d_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [42, 8];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 1560 rounds of 8 mm in 24-round magazines
    for (b of py_range(65).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "breda_38_8mm_magazine", false));
    }
    // 304 rounds: 23 API clips and 15 HEFI clips
    z.ai.ammo_rack_capacity = 38;
    for (b of py_range(23).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "20mm_breda_m35_magazine", false));
    }
    for (b of py_range(15).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "20mm_breda_m35_magazine", false);
        world_builder.load_magazine(world, temp, "Breda_20_HEFI");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 1;
    z.ai.max_wheels = 8;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(2).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "l6_40_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "l6_40_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "l6_40_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "l6_40_wheel", false));
    }
    return z;
});
