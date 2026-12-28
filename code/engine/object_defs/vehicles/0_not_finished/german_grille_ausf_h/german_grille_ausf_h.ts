/**
 *
 * german_grille_ausf_h object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 15 cm sIG 33 (Sf) auf Pz.Kpfw. 38(t) Ausf. H "Grille". Rear-engine
 * 38(t) hull. Placeholder sprites until the finished art lands. Stays
 * in 0_not_finished and is not added to squads. notes.txt: scale the
 * top view by width at 8 pixels to a foot.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_grille_ausf_h")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // Grille Ausf. H. Placeholder sprites; not in squads yet.
    // notes.txt: rear-engine 38(t), gun at the front, top view scaled by width.
    z = new WorldObject(world, ["grille_ausf_h_chassis"], AIVehicle);
    z.name = "Grille Ausf. H";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = true;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    py_set(z.ai.vehicle_armor, "top", [8, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [50, 15, 0]);
    py_set(z.ai.vehicle_armor, "rear", [15, 16, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [15, 10, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [15, 10, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [25, 12, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [15, 10, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "grille_ausf_h_turret", true);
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
    role.seat_rotation = 90;
    role.seat_offset = [4, 10];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("loader", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_rotation = 90;
    role.seat_offset = [8, (-(10))];
    z.ai.vehicle_crew.push(role);
    // 35 km/h on the road, 14 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 255.2;
    z.ai.max_offroad_speed = 102.1;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 80;
    // hull about 4.61 m long and 2.16 m wide. radius 28 is the half-width.
    z.bounding_circles.push([[(-(40.0)), 0.0], 28]);
    z.bounding_circles.push([[(-(13.0)), 0.0], 28]);
    z.bounding_circles.push([[13.0, 0.0], 28]);
    z.bounding_circles.push([[40.0, 0.0], 28]);
    z.weight = 11500;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 220;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "praga_epa_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [48, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 15 rounds: 12 Igr. 38 HE and 3 Igr. 39 Hl/A HEAT
    z.ai.ammo_rack_capacity = 15;
    for (b of py_range(12).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "150mm_sig33_magazine", false));
    }
    for (b of py_range(3).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "150mm_sig33_magazine", false);
        world_builder.load_magazine(world, temp, "Igr_39_HlA_150");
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
