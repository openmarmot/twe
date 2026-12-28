/**
 *
 * german_nashorn object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Sd.Kfz. 164 Nashorn. Placeholder sprites until the finished art lands.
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

export const create = register_object("german_nashorn")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // ref : https://en.wikipedia.org/wiki/Nashorn
    // Geschutzwagen III/IV hull, 8.8 cm Pak 43/1 L/71, open fighting compartment.
    z = new WorldObject(world, ["nashorn_chassis"], AIVehicle);
    z.name = "Nashorn";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = true;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    // vehicle_armor is the lower hull. passenger_compartment_armor is the
    // open-top superstructure.
    py_set(z.ai.vehicle_armor, "top", [10, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [20, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [20, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [30, 15, 0]);
    py_set(z.ai.vehicle_armor, "rear", [20, 15, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [15, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [10, 15, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [10, 15, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [15, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [10, 10, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "nashorn_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    // driver and radio operator sit in the enclosed front hull.
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("radio_operator", z);
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    z.ai.vehicle_crew.push(role);
    // commander, gunner, and assistant gunner stand in the open rear compartment.
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = main_turret;
    role.seat_visible = true;
    role.seat_offset = [24, (-(10))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.seat_visible = true;
    role.seat_offset = [24, 12];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [48, 0];
    z.ai.vehicle_crew.push(role);
    // 42 km/h on the road, 18 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 306.2;
    z.ai.max_offroad_speed = 131.2;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    // hull sprite is about 163 px long and 77 px wide, centered.
    // radius 38 is the half-width. local +x is the rear.
    z.bounding_circles.push([[(-(60.0)), 0.0], 38]);
    z.bounding_circles.push([[(-(20.0)), 0.0], 38]);
    z.bounding_circles.push([[20.0, 0.0], 38]);
    z.bounding_circles.push([[60.0, 0.0], 38]);
    z.weight = 24000;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "maybach_hl120_trm_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [20, 18];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 40 rounds. 28 PzGr. 39 and 12 Sprgr. 34.
    z.ai.ammo_rack_capacity = 40;
    for (b of py_range(28).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "8.8cm_pak43_l71_magazine", false));
    }
    for (b of py_range(12).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "8.8cm_pak43_l71_magazine", false);
        world_builder.load_magazine(world, temp, "Sprgr_34_88_L71");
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
