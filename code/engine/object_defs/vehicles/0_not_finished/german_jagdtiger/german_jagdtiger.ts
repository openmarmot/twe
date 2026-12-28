/**
 *
 * german_jagdtiger object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Sd.Kfz. 186 Jagdtiger. Placeholder sprites until the finished art lands.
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

export const create = register_object("german_jagdtiger")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let mg_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // Jagdtiger, Sd.Kfz. 186. Placeholder sprites; not in squads yet.
    z = new WorldObject(world, ["jagdtiger_chassis"], AIVehicle);
    z.name = "Jagdtiger";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = false;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    // vehicle_armor is the hull. passenger_compartment_armor is the casemate.
    py_set(z.ai.vehicle_armor, "top", [40, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [40, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [80, 25, 0]);
    py_set(z.ai.vehicle_armor, "right", [80, 25, 0]);
    py_set(z.ai.vehicle_armor, "front", [150, 50, 0]);
    py_set(z.ai.vehicle_armor, "rear", [80, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [40, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [40, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [80, 25, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [80, 25, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [250, 15, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [80, 5, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "jagdtiger_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    mg_turret = world_builder.spawn_object(world, world_coords, "jagdtiger_hull_mg", true);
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
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 255.2;
    z.ai.max_offroad_speed = 109.4;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 110;
    z.bounding_circles.push([[(-(70.0)), 0.0], 48]);
    z.bounding_circles.push([[(-(24.0)), 0.0], 48]);
    z.bounding_circles.push([[24.0, 0.0], 48]);
    z.bounding_circles.push([[70.0, 0.0], 48]);
    z.weight = 71700;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "maybach_hl230_p45_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [85, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 1500 MG 34 rounds in 250-round belts
    for (b of py_range(6).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    z.ai.ammo_rack_capacity = 40;
    for (b of py_range(20).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "128mm_pak44_l55_magazine", false));
    }
    for (b of py_range(20).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "128mm_pak44_l55_magazine", false);
        world_builder.load_magazine(world, temp, "Sprgr_128_L55");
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
