/**
 * 
 * soviet_t34_85 object definition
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

export const create = register_object("soviet_t34_85")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let mg_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // ref : https://wiki.warthunder.com/T-34-85
    z = new WorldObject(world, ["t34_chassis"], AIVehicle);
    z.name = "T34-85";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    py_set(z.ai.vehicle_armor, "top", [16, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [45, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [45, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [45, 53, 0]); // lower nose. glacis stays 61 degrees
    py_set(z.ai.vehicle_armor, "rear", [40, 47, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [16, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [15, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [40, 40, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [40, 40, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [45, 61, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [40, 47, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "t34_85_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    mg_turret = world_builder.spawn_object(world, world_coords, "t34_hull_mg_turret", true);
    z.ai.turrets.push(mg_turret);
    mg_turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = main_turret;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("bow_gunner", z);
    role.is_gunner = true;
    role.turret = mg_turret;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    z.ai.vehicle_crew.push(role);
    z.ai.max_speed = 367.04;
    z.ai.max_offroad_speed = 177.6;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    z.bounding_circles.push([[(-(54.0)), 0.0], 40]);
    z.bounding_circles.push([[(-(23.0)), 0.0], 40]);
    z.bounding_circles.push([[13.0, 0.0], 40]);
    z.bounding_circles.push([[52.0, 0.0], 40]);
    z.weight = 32000;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "diesel");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "kharkiv_v2-34_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    for (b of py_range(10).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "dtm_magazine", false));
    }
    // T-34-85 basic load was 55: 36 O-365K, 14 AP, 5 BR-365P.
    // This rack is 57, so the two extra rounds are HE.
    // The 14 AP were BR-365 or BR-365K from the same quota. Both were issued
    // in 1944-45, so the quota is split and BR-365 is stocked first.
    z.ai.ammo_rack_capacity = 57;
    for (b of py_range(8).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "85mm_zis_s_53_magazine", false);
        world_builder.load_magazine(world, temp, "BR-365");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(6).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "85mm_zis_s_53_magazine", false);
        world_builder.load_magazine(world, temp, "BR-365k");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(5).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "85mm_zis_s_53_magazine", false);
        world_builder.load_magazine(world, temp, "BR-365P");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(38).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "85mm_zis_s_53_magazine", false);
        world_builder.load_magazine(world, temp, "O365k");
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
