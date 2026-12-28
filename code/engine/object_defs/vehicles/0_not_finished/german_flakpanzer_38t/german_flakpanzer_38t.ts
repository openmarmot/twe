/**
 *
 * german_flakpanzer_38t object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Flakpanzer 38(t) Ausf. M (Sd.Kfz. 140). Open 2 cm Flak 38 on a 38(t)
 * hull. Placeholder sprites until the finished art lands. Stays in
 * 0_not_finished and is not added to squads. notes.txt: scale the top
 * view by width at 8 pixels to a foot.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_flakpanzer_38t")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // Flakpanzer 38(t) Ausf. M. Placeholder sprites; not in squads yet.
    // notes.txt: open 2 cm Flak 38, top view scaled by width.
    z = new WorldObject(world, ["flakpanzer_38t_chassis"], AIVehicle);
    z.name = "Flakpanzer 38(t) Ausf. M";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = true;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    py_set(z.ai.vehicle_armor, "top", [8, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [18, 15, 0]); // lower nose
    py_set(z.ai.vehicle_armor, "rear", [10, 45, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [15, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [15, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [18, 20, 0]); // driver cab
    py_set(z.ai.passenger_compartment_armor, "rear", [10, 45, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "flakpanzer_38t_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("radio_operator", z);
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    z.ai.vehicle_crew.push(role);
    // commander also lays the 2 cm Flak 38
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.is_commander = true;
    role.turret = main_turret;
    role.seat_visible = true;
    role.seat_offset = [28, 0];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [34, 10];
    z.ai.vehicle_crew.push(role);
    // 42 km/h on the road, 20 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 306.2;
    z.ai.max_offroad_speed = 145.8;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 80;
    // hull about 4.61 m long and 2.14 m wide. radius 28 is the half-width.
    z.bounding_circles.push([[(-(40.0)), 0.0], 28]);
    z.bounding_circles.push([[(-(13.0)), 0.0], 28]);
    z.bounding_circles.push([[13.0, 0.0], 28]);
    z.bounding_circles.push([[40.0, 0.0], 28]);
    z.weight = 9800;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 220;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "praga_ac_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [20, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 1,040 rounds: 17 API-T and 35 HE 20-round magazines
    z.ai.ammo_rack_capacity = 52;
    for (b of py_range(17).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "2cm_flak38_magazine", false));
    }
    for (b of py_range(35).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "2cm_flak38_magazine", false);
        world_builder.load_magazine(world, temp, "20x138_HE");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 1;
    z.ai.max_wheels = 8;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(2).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "panzer38t_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "panzer38t_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "panzer38t_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "panzer38t_wheel", false));
    }
    return z;
});
