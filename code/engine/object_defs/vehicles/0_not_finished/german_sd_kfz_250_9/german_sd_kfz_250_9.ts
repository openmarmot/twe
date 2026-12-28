/**
 *
 * german_sd_kfz_250_9 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Sd.Kfz. 250/9. Same light half-track with the 2 cm turret. Recon
 * vehicle, still in service in 1945. Placeholder sprites until the
 * finished art lands. Stays in 0_not_finished and is not added to
 * squads. notes.txt: scale the top view by width at 8 pixels to a foot.
 */

import { py_bool, py_eq, py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_sd_kfz_250_9")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // Sd.Kfz. 250/9. Placeholder sprites; not in squads yet.
    // notes.txt: same light half-track with the 2 cm turret.
    z = new WorldObject(world, ["sd_kfz_250_9_chassis"], AIVehicle);
    z.name = "Sd.Kfz.250/9";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.is_transport = false;
    z.ai.open_top = true;
    py_set(z.ai.vehicle_armor, "top", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [6, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [8, 35, 0]);
    py_set(z.ai.vehicle_armor, "right", [8, 35, 0]);
    py_set(z.ai.vehicle_armor, "front", [14.5, 30, 0]);
    py_set(z.ai.vehicle_armor, "rear", [10, 10, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [6, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [8, 35, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [8, 35, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [14.5, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [10, 10, 0]);
    turret = world_builder.spawn_object(world, world_coords, "sd_kfz_250_9_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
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
    role.turret = turret;
    role.seat_visible = true;
    role.seat_offset = [14, 0];
    z.ai.vehicle_crew.push(role);
    // 65 km/h on the road, 25 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "half_track";
    z.ai.max_speed = 473.9;
    z.ai.max_offroad_speed = 182.3;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 80;
    // hull about 4.61 m long and 1.95 m wide. radius 26 is the half-width.
    z.bounding_circles.push([[(-(45.0)), 0.0], 26]);
    z.bounding_circles.push([[(-(15.0)), 0.0], 26]);
    z.bounding_circles.push([[15.0, 0.0], 26]);
    z.bounding_circles.push([[45.0, 0.0], 26]);
    z.weight = 6100;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 140;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "maybach_hl42_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [55, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    if (py_bool(py_eq(random.randint(0, 1), 1))) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "panzerfaust_100", false));
    }
    // ~1100 MG 34 rounds in 250-round belts
    for (b of py_range(4).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    // 100 rounds: 5 API-T and 5 HE 10-round magazines
    z.ai.ammo_rack_capacity = 10;
    for (b of py_range(5).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "2cm_kwk38_l55_magazine", false));
    }
    for (b of py_range(5).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "2cm_kwk38_l55_magazine", false);
        world_builder.load_magazine(world, temp, "20x138_HE");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 5;
    z.ai.max_wheels = 18;
    z.ai.max_spare_wheels = 0;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    for (b of py_range(8).toArray()) {
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    }
    return z;
});
