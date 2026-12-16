/**
 * 
 * german_rso_pak object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_rso_pak")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // ref : https://en.wikipedia.org/wiki/Raupenschlepper_Ost
    // ref : https://truck-encyclopedia.com/ww2/us/dodge-WC-62-63-6x6.php
    z = new WorldObject(world, ["rso_pak"], AIVehicle);
    z.name = "Raupenschlepper Ost PAK";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.passenger_compartment_ammo_racks = true;
    py_set(z.ai.vehicle_armor, "top", [5, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [5, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [5, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [5, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [5.20, 20, 0]);
    py_set(z.ai.vehicle_armor, "rear", [5, 0, 0]);
    turret = world_builder.spawn_object(world, world_coords, "251_pak40_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    turret.ai.position_offset = [11, 0];
    turret.ai.rotation_range = [(-(360)), 360];
    turret.ai.primary_turret = true;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    role.seat_visible = true;
    role.seat_offset = [(-(39)), (-(13))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = turret;
    role.seat_visible = true;
    role.seat_rotates_with_turret = true;
    role.seat_offset = [16.0, (-(15.0))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.seat_visible = true;
    role.turret = turret;
    role.seat_rotates_with_turret = true;
    role.seat_offset = [14.0, 14.0];
    z.ai.vehicle_crew.push(role);
    z.ai.max_speed = 224.96;
    z.ai.max_offroad_speed = 177.6;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    z.bounding_circles.push([[(-(35.0)), 0.0], 25]);
    z.bounding_circles.push([[(-(10.0)), 0.0], 25]);
    z.bounding_circles.push([[18.0, 0.0], 25]);
    z.bounding_circles.push([[35.0, 0.0], 25]);
    // 7.5 cm Pak 40/4 auf RSO. sources give 5.2 or 5.4 tonnes
    z.weight = 5200;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "diesel");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "deutz_diesel_65hp_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.ai.ammo_rack_capacity = 24;
    for (b of py_range(17).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "75mm_pak40_magazine", false));
    }
    for (b of py_range(3).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "75mm_pak40_magazine", false);
        world_builder.load_magazine(world, temp, "PzGr40_75_PAK40");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(4).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "75mm_pak40_magazine", false);
        world_builder.load_magazine(world, temp, "Sprgr_34_75_L48");
        z.ai.ammo_rack.push(temp);
    }
    z.rotation_angle = py_float(random.randint(0, 359));
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 1;
    z.ai.max_wheels = 8;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(2).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "rso_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "rso_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "rso_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "rso_wheel", false));
    }
    return z;
});
