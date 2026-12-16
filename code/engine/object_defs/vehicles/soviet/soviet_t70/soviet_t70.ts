/**
 * 
 * soviet_t70 object definition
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

export const create = register_object("soviet_t70")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // ref : https://old-wiki.warthunder.com/T-70
    z = new WorldObject(world, ["t70_chassis"], AIVehicle);
    z.name = "T70";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    py_set(z.ai.vehicle_armor, "top", [10, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [45, 31, 0]);
    py_set(z.ai.vehicle_armor, "rear", [25, 43, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [10, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [15, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [15, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [35, 62, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [10, 70, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "t70_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.is_commander = true;
    role.turret = main_turret;
    z.ai.vehicle_crew.push(role);
    z.ai.max_speed = 367.04;
    z.ai.max_offroad_speed = 177.6;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    z.bounding_circles.push([[(-(35.0)), 0.0], 30]);
    z.bounding_circles.push([[(-(11.0)), 0.0], 30]);
    z.bounding_circles.push([[13.0, 0.0], 30]);
    z.bounding_circles.push([[32.0, 0.0], 30]);
    z.weight = 9200;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    // two GAZ-202 gasoline engines, paired as the GAZ-203
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "gaz_202_engine", false));
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "gaz_202_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    py_get(z.ai.engines, 1).ai.exhaust_position_offset = [75, (-(10))];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    for (b of py_range(10).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "dtm_magazine", false));
    }
    // 45-round rack stays. The gun already holds one BR-240.
    // O-240 is the larger share of that rack: 17 BR-240 and 28 O-240.
    z.ai.ammo_rack_capacity = 45;
    for (b of py_range(17).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "45mm_19k_magazine", false));
    }
    for (b of py_range(28).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "45mm_19k_magazine", false);
        world_builder.load_magazine(world, temp, "O-240");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 2;
    z.ai.min_wheels_per_side_rear = 2;
    z.ai.max_wheels = 12;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(3).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "t34_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "t34_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "t34_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "t34_wheel", false));
    }
    return z;
});
