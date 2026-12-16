/**
 * 
 * german_sd_kfz_251_base object definition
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

export const create = register_object("german_sd_kfz_251_base")(function create(world: any, world_coords: any): any {
    let z: any;
    let b: any;

    // ref : https://tanks-encyclopedia.com/ww2/nazi_germany/sdkfz-251_hanomag.php
    z = new WorldObject(world, ["sd_kfz_251"], AIVehicle);
    z.name = "Sd.Kfz.251";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_transport = true;
    z.ai.open_top = true;
    py_set(z.ai.vehicle_armor, "top", [8, 8, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [8, 19, 0]);
    py_set(z.ai.vehicle_armor, "right", [8, 19, 0]);
    py_set(z.ai.vehicle_armor, "front", [14.5, 20, 0]);
    py_set(z.ai.vehicle_armor, "rear", [8, 31, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [8, 35, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [8, 35, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [14.5, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [8, 31, 0]);
    z.ai.max_speed = 385.9;
    z.ai.max_offroad_speed = 177.6;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100; // 50
    z.bounding_circles.push([[(-(52)), 0], 25]);
    z.bounding_circles.push([[(-(27)), 0], 25]);
    z.bounding_circles.push([[(-(2)), 0], 25]);
    z.bounding_circles.push([[22, 0], 25]);
    z.bounding_circles.push([[51, 0], 25]);
    z.weight = 7800;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "maybach_hl42_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    z.ai.engine_at_front = true;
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
