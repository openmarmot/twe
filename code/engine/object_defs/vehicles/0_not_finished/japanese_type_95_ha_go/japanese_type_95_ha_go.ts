/**
 *
 * japanese_type_95_ha_go object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Type 95 Ha-Go. Japanese light tank used in China, the Pacific,
 * and the home islands. Placeholder sprites until the finished art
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

export const create = register_object("japanese_type_95_ha_go")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let mg_turret: any;
    let rear_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // Type 95 Ha-Go. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["ha_go_chassis"], AIVehicle);
    z.name = "Type 95 Ha-Go";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = false;
    py_set(z.ai.vehicle_armor, "top", [8, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [12, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [12, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [12, 0, 0]);
    py_set(z.ai.vehicle_armor, "rear", [10, 26, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [8, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [12, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [12, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [12, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [10, 26, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "ha_go_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    mg_turret = world_builder.spawn_object(world, world_coords, "ha_go_hull_mg", true);
    z.ai.turrets.push(mg_turret);
    mg_turret.ai.vehicle = z;
    rear_turret = world_builder.spawn_object(world, world_coords, "ha_go_rear_mg", true);
    z.ai.turrets.push(rear_turret);
    rear_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("bow_gunner", z);
    role.is_gunner = true;
    role.turret = mg_turret;
    z.ai.vehicle_crew.push(role);
    // one-man turret: commander guns, loads, and commands
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.is_gunner = true;
    role.is_assistant_gunner = true;
    role.turret = main_turret;
    z.ai.vehicle_crew.push(role);
    // 45 km/h on the road, 26 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 328.1;
    z.ai.max_offroad_speed = 189.6;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 80;
    // hull about 4.38 m long and 2.07 m wide. radius 27 is the half-width.
    z.bounding_circles.push([[(-(40.0)), 0.0], 27]);
    z.bounding_circles.push([[(-(13.0)), 0.0], 27]);
    z.bounding_circles.push([[13.0, 0.0], 27]);
    z.bounding_circles.push([[40.0, 0.0], 27]);
    z.weight = 7400;
    z.drag_coefficient = 0.9;
    z.frontal_area = 4;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 164;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "diesel");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "mitsubishi_a6120vde_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [48, 8];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // about 3000 rounds of 7.7 mm in 20-round strips
    for (b of py_range(150).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "type97_77mm_mg_magazine", false));
    }
    // 120 rounds: 70 Type 94 APHE, 50 Type 94 HE
    z.ai.ammo_rack_capacity = 120;
    for (b of py_range(70).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "37mm_type94_magazine", false));
    }
    for (b of py_range(50).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "37mm_type94_magazine", false);
        world_builder.load_magazine(world, temp, "Type94_37_HE");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 2;
    z.ai.min_wheels_per_side_rear = 2;
    z.ai.max_wheels = 8;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(2).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "ha_go_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "ha_go_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "ha_go_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "ha_go_wheel", false));
    }
    return z;
});
