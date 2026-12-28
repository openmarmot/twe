/**
 *
 * american_willys_mb object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Willys MB 1/4-ton 4x4 jeep. Standard Allied light car of 1945.
 * notes.txt does not list a pedestal MG, so this stays unarmed like
 * the GAZ-67 and Kubelwagen. Placeholder sprite until the finished
 * art lands. Stays in 0_not_finished and is not added to squads.
 */

import { py_float, py_get } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("american_willys_mb")(function create(world: any, world_coords: any): any {
    let z: any;
    let driver: any;
    let x: any;
    let passenger: any;

    // Willys MB. Placeholder sprite; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    // unarmored, same convention as soviet_gaz_67 and german_kubelwagen.
    z = new WorldObject(world, ["willys_mb_chassis"], AIVehicle);
    z.name = "Willys MB";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_transport = true;
    z.ai.requires_afv_training = false;
    z.ai.open_top = true;
    z.ai.drivetrain = "wheeled_4x4";
    // 105 km/h on the road, 45 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.max_speed = 765.6;
    z.ai.max_offroad_speed = 328.1;
    driver = new VehicleRole("driver", z);
    driver.is_driver = true;
    driver.seat_visible = true;
    z.ai.vehicle_crew.push(driver);
    for (x of py_range(3).toArray()) {
        passenger = new VehicleRole("passenger", z);
        passenger.is_passenger = true;
        passenger.seat_visible = true;
        z.ai.vehicle_crew.push(passenger);
    }
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 50;
    // body about 3.35 m long and 1.58 m wide.
    z.bounding_circles.push([[(-(32.0)), 0.0], 21]);
    z.bounding_circles.push([[(-(10.0)), 0.0], 21]);
    z.bounding_circles.push([[10.0, 0.0], 21]);
    z.bounding_circles.push([[32.0, 0.0], 21]);
    z.weight = 1475;
    z.drag_coefficient = 0.8;
    z.frontal_area = 3;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 57;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "willys_l134_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [40, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 1;
    z.ai.max_wheels = 4;
    z.ai.max_spare_wheels = 1;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.ai.spare_wheels.push(world_builder.spawn_object(world, world_coords, "volkswagen_wheel", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    return z;
});
