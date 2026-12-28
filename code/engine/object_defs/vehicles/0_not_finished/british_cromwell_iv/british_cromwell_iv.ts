/**
 *
 * british_cromwell_iv object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Cromwell Mk IV. British cruiser tank with the OQF 75 mm Mk V.
 * Placeholder sprites until the finished art lands. Stays in
 * 0_not_finished and is not added to squads.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("british_cromwell_iv")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let mg_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // Cromwell Mk IV. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["cromwell_iv_chassis"], AIVehicle);
    z.name = "Cromwell Mk IV";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = false;
    py_set(z.ai.vehicle_armor, "top", [20, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [14, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [32, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [32, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [63.5, 0, 0]);
    py_set(z.ai.vehicle_armor, "rear", [32, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [20, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [14, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [32, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [32, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [63.5, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [32, 0, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "cromwell_iv_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    mg_turret = world_builder.spawn_object(world, world_coords, "cromwell_iv_hull_mg", true);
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
    // 52 km/h on the road, 29 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 379.1;
    z.ai.max_offroad_speed = 211.4;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    // hull about 6.35 m long and 2.91 m wide. radius 38 is the half-width.
    z.bounding_circles.push([[(-(56.0)), 0.0], 38]);
    z.bounding_circles.push([[(-(19.0)), 0.0], 38]);
    z.bounding_circles.push([[19.0, 0.0], 38]);
    z.bounding_circles.push([[56.0, 0.0], 38]);
    z.weight = 28000;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    // 527 L, stored as imperial gallons like the other petrol tanks
    py_get(z.ai.fuel_tanks, 0).volume = 116;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "rolls_royce_meteor_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 4950 Besa rounds in 225-round belts
    for (b of py_range(22).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "besa_792mm_belt", false));
    }
    // 64 rounds: 22 M61 APCBC, 42 M48 HE. Smoke is not modeled, so the
    // historical 10 percent smoke load is carried as extra M48 HE.
    z.ai.ammo_rack_capacity = 64;
    for (b of py_range(22).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "75mm_oqf_mkv_magazine", false));
    }
    for (b of py_range(42).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "75mm_oqf_mkv_magazine", false);
        world_builder.load_magazine(world, temp, "M48_75");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 3;
    z.ai.min_wheels_per_side_rear = 3;
    z.ai.max_wheels = 12;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(3).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "cromwell_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "cromwell_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "cromwell_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "cromwell_wheel", false));
    }
    return z;
});
