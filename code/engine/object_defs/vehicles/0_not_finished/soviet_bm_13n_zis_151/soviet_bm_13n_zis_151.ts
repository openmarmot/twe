/**
 *
 * soviet_bm_13n_zis_151 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * BM-13N Katyusha, 16-rail 132 mm launcher on a ZiS-151. Placeholder
 * sprites until the finished art lands. Stays in 0_not_finished and
 * is not added to squads.
 */

import { py_float, py_get } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_bm_13n_zis_151")(function create(world: any, world_coords: any): any {
    let z: any;
    let launcher: any;
    let role: any;
    let x: any;
    let passenger: any;

    // BM-13N on ZiS-151. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    // 2.30 m is about 60 px. unarmored.
    z = new WorldObject(world, ["bm_13n_zis_151_chassis"], AIVehicle);
    z.name = "BM-13N Katyusha";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = false;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = false;
    launcher = world_builder.spawn_object(world, world_coords, "bm_13n_zis_151_turret", true);
    z.ai.turrets.push(launcher);
    launcher.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = launcher;
    z.ai.vehicle_crew.push(role);
    for (x of py_range(3).toArray()) {
        passenger = new VehicleRole("passenger", z);
        passenger.is_passenger = true;
        z.ai.vehicle_crew.push(passenger);
    }
    // 6x6. wheeled_6x6 is not a drivetrain profile, so this uses
    // wheeled_4x4 like the other all-wheel-drive trucks.
    // 50 km/h loaded on the road, 27 km/h cross-country.
    // 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "wheeled_4x4";
    z.ai.max_speed = 364.6;
    z.ai.max_offroad_speed = 196.9;
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    // body about 7.20 m long and 2.30 m wide. radius 30 is the half-width.
    z.bounding_circles.push([[(-(70.0)), 0.0], 30]);
    z.bounding_circles.push([[(-(23.0)), 0.0], 30]);
    z.bounding_circles.push([[23.0, 0.0], 30]);
    z.bounding_circles.push([[70.0, 0.0], 30]);
    // combat loaded weight 7890 kg
    z.weight = 7890;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 300;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "zis_121_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [85, 10];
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
    // one spare 16-rocket load on the rack
    z.ai.ammo_rack_capacity = 1;
    z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "132mm_bm13n_magazine", false));
    return z;
});
