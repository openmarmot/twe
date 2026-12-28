/**
 *
 * american_m43_hmc object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 8-inch Howitzer Motor Carriage M43. US self-propelled howitzer on a
 * widened M4 HVSS chassis. Only a few dozen were built. Placeholder
 * sprites until the finished art lands. Stays in 0_not_finished and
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

export const create = register_object("american_m43_hmc")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let role: any;
    let b: any;

    // M43 HMC. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["m43_hmc_chassis"], AIVehicle);
    z.name = "M43 HMC";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = true;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    // vehicle_armor is the lower hull. passenger_compartment_armor is the
    // cab and upper hull. the rear fighting deck is open.
    // cast lower front is 50.8-108 mm; 70 mm at 30 degrees is the mid value.
    py_set(z.ai.vehicle_armor, "top", [12.7, 90, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [25.4, 90, 0]);
    py_set(z.ai.vehicle_armor, "left", [25.4, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [25.4, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [70, 30, 0]);
    py_set(z.ai.vehicle_armor, "rear", [19.1, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [12.7, 90, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [12.7, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [12.7, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [12.7, 58, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [19.1, 0, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "m43_hmc_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    // driver sits in the cab. commander and six gun crew work the open deck.
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = main_turret;
    role.seat_visible = true;
    role.seat_offset = [38, (-(12))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    role.seat_visible = true;
    role.seat_offset = [38, 14];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [52, (-(10))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("loader", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [52, 10];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("loader", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [64, (-(8))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("loader", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [64, 8];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("loader", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [74, 0];
    z.ai.vehicle_crew.push(role);
    // 39 km/h on the road, 22 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 284.3;
    z.ai.max_offroad_speed = 160.4;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 110;
    // hull about 7.12 m long and 3.15 m wide. radius 42 is the half-width.
    z.bounding_circles.push([[(-(70.0)), 0.0], 42]);
    z.bounding_circles.push([[(-(23.0)), 0.0], 42]);
    z.bounding_circles.push([[23.0, 0.0], 42]);
    z.bounding_circles.push([[70.0, 0.0], 42]);
    z.weight = 36300;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 814;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "continental_r975_c4_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [78, 12];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 16 rounds of M106 HE
    z.ai.ammo_rack_capacity = 16;
    for (b of py_range(16).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "203mm_m1_magazine", false));
    }
    z.ai.min_wheels_per_side_front = 3;
    z.ai.min_wheels_per_side_rear = 3;
    z.ai.max_wheels = 12;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(3).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "sherman_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "sherman_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "sherman_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "sherman_wheel", false));
    }
    return z;
});
