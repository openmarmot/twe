/**
 *
 * british_churchill_iv object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Churchill Mk IV. British infantry tank with the OQF 6-pdr Mk V.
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

export const create = register_object("british_churchill_iv")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let mg_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // Churchill Mk IV. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["churchill_iv_chassis"], AIVehicle);
    z.name = "Churchill Mk IV";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = false;
    py_set(z.ai.vehicle_armor, "top", [19, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [19, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [76, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [76, 0, 0]);
    // driver plate 102 mm at 4 deg from vertical
    py_set(z.ai.vehicle_armor, "front", [102, 4, 0]);
    py_set(z.ai.vehicle_armor, "rear", [51, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [19, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [19, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [76, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [76, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [102, 4, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [51, 0, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "churchill_iv_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    mg_turret = world_builder.spawn_object(world, world_coords, "churchill_iv_hull_mg", true);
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
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    z.ai.vehicle_crew.push(role);
    // 25 km/h on the road, 13 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 182.3;
    z.ai.max_offroad_speed = 94.8;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 110;
    // hull about 7.49 m long and 3.25 m wide. radius 43 is the half-width.
    z.bounding_circles.push([[(-(66.0)), 0.0], 43]);
    z.bounding_circles.push([[(-(22.0)), 0.0], 43]);
    z.bounding_circles.push([[22.0, 0.0], 43]);
    z.bounding_circles.push([[66.0, 0.0], 43]);
    z.weight = 39600;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    // 682 L, stored as imperial gallons like the other petrol tanks
    py_get(z.ai.fuel_tanks, 0).volume = 150;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "bedford_twin_six_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [90, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 9450 Besa rounds in 225-round belts
    for (b of py_range(42).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "besa_792mm_belt", false));
    }
    // 84 rounds: 50 APCBC, 26 HE, 8 APDS
    z.ai.ammo_rack_capacity = 84;
    for (b of py_range(50).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "57mm_6pdr_magazine", false));
    }
    for (b of py_range(26).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "57mm_6pdr_magazine", false);
        world_builder.load_magazine(world, temp, "HE_57_6pdr");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(8).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "57mm_6pdr_magazine", false);
        world_builder.load_magazine(world, temp, "APDS_57_6pdr");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 3;
    z.ai.min_wheels_per_side_rear = 3;
    z.ai.max_wheels = 12;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(3).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "churchill_iv_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "churchill_iv_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "churchill_iv_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "churchill_iv_wheel", false));
    }
    return z;
});
