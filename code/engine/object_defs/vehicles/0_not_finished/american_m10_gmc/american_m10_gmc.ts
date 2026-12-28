/**
 *
 * american_m10_gmc object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 3-inch GMC M10 Wolverine. US and Allied tank destroyer still in
 * service in 1945. Placeholder sprites until the finished art lands.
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

export const create = register_object("american_m10_gmc")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let aa_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // M10 GMC. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["m10_gmc_chassis"], AIVehicle);
    z.name = "M10 GMC";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = true;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    // vehicle_armor is the lower hull. passenger_compartment_armor is the
    // upper hull. the turret is open.
    py_set(z.ai.vehicle_armor, "top", [19, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [13, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [25, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [25, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [51, 0, 0]);
    py_set(z.ai.vehicle_armor, "rear", [25, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [19, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [13, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [19, 38, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [19, 38, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [38, 55, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [19, 38, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "m10_gmc_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    aa_turret = world_builder.spawn_object(world, world_coords, "m10_gmc_aa_mg", true);
    z.ai.turrets.push(aa_turret);
    aa_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    // driver and assistant driver sit in the enclosed front hull. no bow MG.
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("radio_operator", z);
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = main_turret;
    role.seat_visible = true;
    role.seat_offset = [16, (-(8))];
    z.ai.vehicle_crew.push(role);
    // commander fires the turret-rear .50
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.is_gunner = true;
    role.turret = aa_turret;
    role.seat_visible = true;
    role.seat_offset = [20, 10];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [26, 0];
    z.ai.vehicle_crew.push(role);
    // 48 km/h on the road, 28 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 350.0;
    z.ai.max_offroad_speed = 204.1;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    // hull about 5.97 m long and 3.05 m wide. radius 40 is the half-width.
    z.bounding_circles.push([[(-(56.0)), 0.0], 40]);
    z.bounding_circles.push([[(-(19.0)), 0.0], 40]);
    z.bounding_circles.push([[19.0, 0.0], 40]);
    z.bounding_circles.push([[56.0, 0.0], 40]);
    z.weight = 29600;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 625;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "diesel");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "gm_6046_diesel_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [74, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 1000 rounds of .50 in 100-round belts
    for (b of py_range(10).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "m2_browning_belt", false));
    }
    // 54 rounds: 30 M62 APCBC-HE, 19 M42A1 HE, 5 M93 HVAP
    z.ai.ammo_rack_capacity = 54;
    for (b of py_range(30).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "76mm_m7_magazine", false));
    }
    for (b of py_range(19).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "76mm_m7_magazine", false);
        world_builder.load_magazine(world, temp, "M42A1_76");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(5).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "76mm_m7_magazine", false);
        world_builder.load_magazine(world, temp, "M93_76");
        z.ai.ammo_rack.push(temp);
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
