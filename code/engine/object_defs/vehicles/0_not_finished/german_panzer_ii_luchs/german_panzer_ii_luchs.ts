/**
 *
 * german_panzer_ii_luchs object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Panzer II Ausf. L Luchs (Sd.Kfz. 123). Recon tank. About 100 built,
 * and some were still running in 1945. Placeholder sprites until the
 * finished art lands. Stays in 0_not_finished and is not added to
 * squads. notes.txt: scale the top view by width at 8 pixels to a foot.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_panzer_ii_luchs")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // Panzer II Ausf. L Luchs. Placeholder sprites; not in squads yet.
    // notes.txt: recon tank, top view scaled by width.
    z = new WorldObject(world, ["panzer_ii_luchs_chassis"], AIVehicle);
    z.name = "Panzer II Ausf. L Luchs";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = false;
    py_set(z.ai.vehicle_armor, "top", [10, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [20, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [20, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [30, 10, 0]);
    py_set(z.ai.vehicle_armor, "rear", [20, 28, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [10, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [20, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [20, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [30, 10, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [20, 28, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "panzer_ii_luchs_turret", true);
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
    // commander also mans the 2 cm turret
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.is_commander = true;
    role.turret = main_turret;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    z.ai.vehicle_crew.push(role);
    // 60 km/h on the road, 42 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 437.5;
    z.ai.max_offroad_speed = 306.2;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 90;
    // hull about 4.63 m long and 2.48 m wide. radius 33 is the half-width.
    z.bounding_circles.push([[(-(45.0)), 0.0], 33]);
    z.bounding_circles.push([[(-(15.0)), 0.0], 33]);
    z.bounding_circles.push([[15.0, 0.0], 33]);
    z.bounding_circles.push([[45.0, 0.0], 33]);
    z.weight = 13000;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 235;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "maybach_hl66p_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [55, 12];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // ~2250 MG 34 rounds in 250-round belts
    for (b of py_range(9).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    // 320 rounds: 16 API-T and 16 HE 10-round magazines
    z.ai.ammo_rack_capacity = 32;
    for (b of py_range(16).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "2cm_kwk38_l55_magazine", false));
    }
    for (b of py_range(16).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "2cm_kwk38_l55_magazine", false);
        world_builder.load_magazine(world, temp, "20x138_HE");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 2;
    z.ai.min_wheels_per_side_rear = 2;
    z.ai.max_wheels = 10;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(3).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "panzeriv_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "panzeriv_wheel", false));
    }
    for (b of py_range(2).toArray()) {
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "panzeriv_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "panzeriv_wheel", false));
    }
    return z;
});
