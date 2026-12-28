/**
 *
 * soviet_zis_6_bz35 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * ZiS-6 6x4 with the BZ-35 fuel tanker body. Placeholder sprite until
 * the finished art lands. Stays in 0_not_finished and is not added to
 * squads.
 */

import { py_float, py_get } from "../../../../../ts_compat/py_runtime.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_zis_6_bz35")(function create(world: any, world_coords: any): any {
    let z: any;
    let driver: any;
    let operator: any;

    // ZiS-6 BZ-35 tanker. Placeholder sprite; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    // 2.22 m is about 58 px. unarmored, unarmed.
    z = new WorldObject(world, ["zis_6_bz35_chassis"], AIVehicle);
    z.name = "ZiS-6 BZ-35";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_transport = true;
    z.ai.requires_afv_training = false;
    z.ai.open_top = false;
    driver = new VehicleRole("driver", z);
    driver.is_driver = true;
    z.ai.vehicle_crew.push(driver);
    operator = new VehicleRole("passenger", z);
    operator.is_passenger = true;
    z.ai.vehicle_crew.push(operator);
    // 6x4. wheeled_6x4 is not a drivetrain profile, so this uses
    // wheeled_4x2 like the ZiS-5 cargo truck.
    // 52 km/h on the road, 22 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "wheeled_4x2";
    z.ai.max_speed = 379.1;
    z.ai.max_offroad_speed = 160.4;
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 90;
    // body about 6.28 m long and 2.22 m wide. radius 29 is the half-width.
    z.bounding_circles.push([[(-(62.0)), 0.0], 29]);
    z.bounding_circles.push([[(-(21.0)), 0.0], 29]);
    z.bounding_circles.push([[21.0, 0.0], 29]);
    z.bounding_circles.push([[62.0, 0.0], 29]);
    // loaded weight 7770 kg. the 3200 L cargo cistern is not vehicle fuel.
    z.weight = 7770;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 60;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    // ZiS-5 / ZiS-6 inline-6, 73 hp.
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "zis_5_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 1;
    z.ai.max_wheels = 6;
    z.ai.max_spare_wheels = 1;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.ai.spare_wheels.push(world_builder.spawn_object(world, world_coords, "251_wheel", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    return z;
});
