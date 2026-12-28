/**
 *
 * american_m8_scott object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 75 mm Howitzer Motor Carriage M8 Scott. 75 mm howitzer on
 * the M5 light-tank hull. US self-propelled artillery, still
 * in cavalry and recon units in 1945. Placeholder sprites
 * until the finished art lands. Stays in 0_not_finished and
 * is not added to squads.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("american_m8_scott")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let aa_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // M8 Scott. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["m8_scott_chassis"], AIVehicle);
    z.name = "M8 Scott";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = true;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    // vehicle_armor is the lower hull. passenger_compartment_armor is the
    // upper hull. the turret is open.
    py_set(z.ai.vehicle_armor, "top", [12.7, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [9.5, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [25.4, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [25.4, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [44.5, 18, 0]);
    py_set(z.ai.vehicle_armor, "rear", [25.4, 10, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [12.7, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [12.7, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [28.6, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [28.6, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [28.6, 45, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [25.4, 10, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "m8_scott_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    aa_turret = world_builder.spawn_object(world, world_coords, "m8_scott_aa_mg", true);
    z.ai.turrets.push(aa_turret);
    aa_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    // assistant driver also loads. no bow MG.
    role = new VehicleRole("radio_operator", z);
    role.is_assistant_gunner = true;
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = main_turret;
    role.seat_visible = true;
    role.seat_offset = [8, (-(8))];
    z.ai.vehicle_crew.push(role);
    // commander fires the turret-ring .50
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.is_gunner = true;
    role.turret = aa_turret;
    role.seat_visible = true;
    role.seat_offset = [10, 8];
    z.ai.vehicle_crew.push(role);
    // 58 km/h on the road, 32 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 422.9;
    z.ai.max_offroad_speed = 233.3;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 85;
    // hull about 4.41 m long and 2.32 m wide. radius 30 is the half-width.
    z.bounding_circles.push([[(-(39.0)), 0.0], 30]);
    z.bounding_circles.push([[(-(13.0)), 0.0], 30]);
    z.bounding_circles.push([[13.0, 0.0], 30]);
    z.bounding_circles.push([[39.0, 0.0], 30]);
    z.weight = 15700;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 340;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "cadillac_twin_44t24_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [54, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 400 rounds of .50 in 100-round belts
    for (b of py_range(4).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "m2_browning_belt", false));
    }
    // 46 rounds: 34 M48 HE, 12 M66 HEAT
    z.ai.ammo_rack_capacity = 46;
    for (b of py_range(34).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "75mm_m2_howitzer_magazine", false));
    }
    for (b of py_range(12).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "75mm_m2_howitzer_magazine", false);
        world_builder.load_magazine(world, temp, "M66_75_HEAT");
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
