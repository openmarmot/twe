/**
 * 
 * german_fa_223_drache object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_float, py_get } from "../../../../../ts_compat/py_runtime.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_fa_223_drache")(function create(world: any, world_coords: any): any {
    let z: any;
    let driver: any;
    let left_rotor: any;
    let right_rotor: any;

    z = new WorldObject(world, ["fa_223_drache", "fa_223_drache"], AIVehicle);
    z.name = "Focke Achgelis 223 Drache";
    driver = new VehicleRole("driver", z);
    driver.is_driver = true;
    z.ai.vehicle_crew.push(driver);
    z.ai.max_speed = 4736;
    z.ai.max_offroad_speed = 177.6;
    z.ai.stall_speed = 100;
    z.ai.rotation_speed = 50;
    z.ai.acceleration = 100;
    z.ai.max_rate_of_climb = 3;
    z.ai.throttle_zero = false;
    z.collision_radius = 200;
    z.is_airplane = true;
    z.is_vehicle = true;
    z.rotation_angle = py_float(random.randint(0, 359));
    z.weight = 4300;
    z.drag_coefficient = 0.8;
    z.frontal_area = 6;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 415;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "bramo_323_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [(-(10)), 65];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_24v", false));
    left_rotor = world_builder.spawn_object(world, world_coords, "fa_223_rotor", true);
    left_rotor.ai.engine = py_get(z.ai.engines, 0);
    left_rotor.ai.position_offset = [(-(50)), (-(180))];
    left_rotor.ai.rotor_rotation = 0;
    left_rotor.ai.vehicle = z;
    z.ai.rotors.push(left_rotor);
    right_rotor = world_builder.spawn_object(world, world_coords, "fa_223_rotor", true);
    right_rotor.ai.engine = py_get(z.ai.engines, 0);
    right_rotor.ai.position_offset = [(-(50)), 180];
    right_rotor.ai.rotor_rotation = 60;
    right_rotor.ai.vehicle = z;
    z.ai.rotors.push(right_rotor);
    return z;
});
