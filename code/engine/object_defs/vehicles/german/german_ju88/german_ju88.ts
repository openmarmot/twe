/**
 * 
 * german_ju88 object definition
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

export const create = register_object("german_ju88")(function create(world: any, world_coords: any): any {
    let z: any;
    let driver: any;
    let mg: any;

    z = new WorldObject(world, ["ju88-winter-weathered", "ju88-winter-weathered"], AIVehicle);
    z.name = "Junkers Ju88";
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
    mg = world_builder.spawn_object(world, world_coords, "mg15", false);
    z.add_inventory(mg);
    z.ai.primary_weapon = mg;
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mg15_drum_magazine", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mg15_drum_magazine", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mg15_drum_magazine", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "mg15_drum_magazine", false));
    z.is_airplane = true;
    z.is_vehicle = true;
    z.rotation_angle = py_float(random.randint(0, 359));
    // Ju 88 A-4 normal loaded weight. fuel mass is not added on top of this
    z.weight = 12100;
    z.drag_coefficient = 0.8;
    z.frontal_area = 6;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 415;
    py_get(z.ai.fuel_tanks, 1).volume = 415;
    py_get(z.ai.fuel_tanks, 2).volume = 425;
    py_get(z.ai.fuel_tanks, 3).volume = 425;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 1), "gas_80_octane");
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 2), "gas_80_octane");
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 3), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "jumo_211", false));
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "jumo_211", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [(-(10)), 65];
    py_get(z.ai.engines, 1).ai.exhaust_position_offset = [(-(10)), (-(75))];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_24v", false));
    return z;
});
