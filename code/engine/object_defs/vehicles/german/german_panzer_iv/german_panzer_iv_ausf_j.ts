/**
 * 
 * german_panzer_iv_ausf_j object definition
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

export const create = register_object("german_panzer_iv_ausf_j")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let mg_turret: any;
    let n_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // ref : https://wiki.warthunder.com/unit/germ_pzkpfw_IV_ausf_G
    z = new WorldObject(world, ["panzer_iv_j_chassis"], AIVehicle);
    z.name = "Panzer IV Ausf. J";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    py_set(z.ai.vehicle_armor, "top", [16, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [30, 0, 1]);
    py_set(z.ai.vehicle_armor, "right", [30, 0, 1]);
    py_set(z.ai.vehicle_armor, "front", [80, 14, 0]); // lower hull, degrees from vertical
    py_set(z.ai.vehicle_armor, "rear", [20, 11, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [16, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [30, 0, 1]);
    py_set(z.ai.passenger_compartment_armor, "right", [30, 0, 1]);
    py_set(z.ai.passenger_compartment_armor, "front", [80, 11, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [20, 11, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "panzer_iv_j_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    mg_turret = world_builder.spawn_object(world, world_coords, "panzer_iv_hull_mg", true);
    z.ai.turrets.push(mg_turret);
    mg_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    n_turret = world_builder.spawn_object(world, world_coords, "nahverteidigungswaffe_turret", true);
    n_turret.ai.vehicle = z;
    z.ai.turrets.push(n_turret);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = main_turret;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("radio_operator", z);
    role.is_gunner = true;
    role.turret = mg_turret;
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.is_gunner = true;
    role.turret = n_turret;
    z.ai.vehicle_crew.push(role);
    z.ai.max_speed = 367.04;
    z.ai.max_offroad_speed = 177.6;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    z.bounding_circles.push([[(-(48.0)), 0.0], 40]);
    z.bounding_circles.push([[(-(20.0)), 0.0], 40]);
    z.bounding_circles.push([[7.0, 0.0], 40]);
    z.bounding_circles.push([[34.0, 0.0], 40]);
    z.bounding_circles.push([[48.0, 0.0], 40]);
    z.weight = 26500;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "maybach_hl120_trm_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "kampfpistole", false));
    for (b of py_range(10).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    for (b of py_range(10).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "kampfpistole_magazine", false));
    }
    z.ai.ammo_rack_capacity = 87;
    for (b of py_range(55).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "75mm_kwk40_l48_magazine", false));
    }
    for (b of py_range(5).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "75mm_kwk40_l48_magazine", false);
        world_builder.load_magazine(world, temp, "PzGr40_75_L48");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(27).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "75mm_kwk40_l48_magazine", false);
        world_builder.load_magazine(world, temp, "Sprgr_34_75_L48");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 3;
    z.ai.min_wheels_per_side_rear = 3;
    z.ai.max_wheels = 16;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(4).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "panzeriv_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "panzeriv_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "panzeriv_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "panzeriv_wheel", false));
    }
    return z;
});
