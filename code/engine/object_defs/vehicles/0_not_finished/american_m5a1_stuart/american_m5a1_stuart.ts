/**
 *
 * american_m5a1_stuart object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Light Tank M5A1 Stuart. US light tank still in service in 1945,
 * including the Pacific. Placeholder sprites until the finished art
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

export const create = register_object("american_m5a1_stuart")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let mg_turret: any;
    let aa_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // M5A1 Stuart. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["m5a1_stuart_chassis"], AIVehicle);
    z.name = "M5A1 Stuart";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = false;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    // vehicle_armor is the lower hull. passenger_compartment_armor is the
    // upper hull.
    py_set(z.ai.vehicle_armor, "top", [13, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [13, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [25, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [25, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [44, 15, 0]);
    py_set(z.ai.vehicle_armor, "rear", [25, 10, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [13, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [29, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [29, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [29, 48, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [25, 10, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "m5a1_stuart_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    mg_turret = world_builder.spawn_object(world, world_coords, "m5a1_stuart_hull_mg", true);
    z.ai.turrets.push(mg_turret);
    mg_turret.ai.vehicle = z;
    aa_turret = world_builder.spawn_object(world, world_coords, "m5a1_stuart_aa_mg", true);
    z.ai.turrets.push(aa_turret);
    aa_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = main_turret;
    z.ai.vehicle_crew.push(role);
    // assistant driver fires the bow .30
    role = new VehicleRole("radio_operator", z);
    role.is_gunner = true;
    role.turret = mg_turret;
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    z.ai.vehicle_crew.push(role);
    // commander loads and fires the turret AA pintle
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.is_gunner = true;
    role.is_assistant_gunner = true;
    role.turret = aa_turret;
    z.ai.vehicle_crew.push(role);
    // 58 km/h on the road, 35 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 422.9;
    z.ai.max_offroad_speed = 255.2;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 80;
    // hull about 4.84 m long and 2.29 m wide. radius 30 is the half-width.
    z.bounding_circles.push([[(-(48.0)), 0.0], 30]);
    z.bounding_circles.push([[(-(16.0)), 0.0], 30]);
    z.bounding_circles.push([[16.0, 0.0], 30]);
    z.bounding_circles.push([[48.0, 0.0], 30]);
    z.weight = 15200;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 405;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "cadillac_twin_44t24_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [58, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 6750 rounds of .30-06 in 250-round belts
    for (b of py_range(27).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "m1919a4_belt", false));
    }
    // 147 rounds: 88 M51B1 APCBC, 59 M63 HE
    z.ai.ammo_rack_capacity = 147;
    for (b of py_range(88).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "37mm_m6_magazine", false));
    }
    for (b of py_range(59).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "37mm_m6_magazine", false);
        world_builder.load_magazine(world, temp, "M63_37");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 2;
    z.ai.min_wheels_per_side_rear = 2;
    z.ai.max_wheels = 8;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(2).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "sherman_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "sherman_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "sherman_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "sherman_wheel", false));
    }
    return z;
});
