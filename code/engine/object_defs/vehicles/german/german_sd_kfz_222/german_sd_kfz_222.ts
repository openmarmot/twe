/**
 * 
 * german_sd_kfz_222 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_bool, py_eq, py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_sd_kfz_222")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let b: any;
    let temp: any;

    z = new WorldObject(world, ["sd_kfz_222_chassis"], AIVehicle);
    z.name = "Sd.Kfz.222";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.cramped_crew_compartment = true;
    z.ai.open_top = true;
    py_set(z.ai.vehicle_armor, "top", [5, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [5, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [8, 35, 0]);
    py_set(z.ai.vehicle_armor, "right", [8, 35, 0]);
    py_set(z.ai.vehicle_armor, "front", [30, 35, 0]);
    py_set(z.ai.vehicle_armor, "rear", [8, 34, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [5, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [5, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [8, 35, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [8, 35, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [14.5, 33, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [8, 34, 0]);
    z.ai.max_speed = 385.9;
    z.ai.max_offroad_speed = 177.6;
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    z.bounding_circles.push([[(-(43.0)), 0.0], 25]);
    z.bounding_circles.push([[(-(20.0)), 0.0], 25]);
    z.bounding_circles.push([[0.0, 0.0], 25]);
    z.bounding_circles.push([[21.0, 0.0], 25]);
    z.bounding_circles.push([[39.0, 0.0], 25]);
    z.weight = 4800;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "horch_38_v8_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    if (py_bool(py_eq(random.randint(0, 1), 1))) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "panzerfaust_100", false));
    }
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 1;
    z.ai.max_wheels = 4;
    z.ai.max_spare_wheels = 1;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.requires_afv_training = true;
    z.ai.is_transport = false;
    turret = world_builder.spawn_object(world, world_coords, "sd_kfz_222_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    py_get(z.ai.turrets, 0).ai.position_offset = [0, 0];
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = turret;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    z.ai.vehicle_crew.push(role);
    // 4 belts plus the 50-round drum on the coax is about 1,050 rounds
    for (b of py_range(4).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    // 100 API-T and 120 HE. The gun already holds one 10-round API-T magazine.
    z.ai.ammo_rack_capacity = 21;
    for (b of py_range(9).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "2cm_kwk38_l55_magazine", false));
    }
    for (b of py_range(12).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "2cm_kwk38_l55_magazine", false);
        world_builder.load_magazine(world, temp, "20x138_HE");
        z.ai.ammo_rack.push(temp);
    }
    return z;
});
