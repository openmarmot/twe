/**
 * 
 * german_panzerjager_tiger_p_elefant object definition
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

export const create = register_object("german_panzerjager_tiger_p_elefant")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let mg_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // a late model Ferdy/Elefant
    // note that 2 of these fought in the battle of berlin !
    z = new WorldObject(world, ["elefant"], AIVehicle);
    z.name = "Panzerjager Tiger P Elefant";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    // vehicle_armor is the lower half
    // passenger_compartment_armor is the upper half
    py_set(z.ai.vehicle_armor, "top", [30, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [20, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [80, 0, 5]);
    py_set(z.ai.vehicle_armor, "right", [80, 0, 5]);
    py_set(z.ai.vehicle_armor, "front", [110, 45, 0]); // 80 on the early models, some sources say the late models were 80+30
    py_set(z.ai.vehicle_armor, "rear", [80, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [30, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [20, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [80, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [80, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [200, 20, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [80, 30, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "elefant_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    mg_turret = world_builder.spawn_object(world, world_coords, "panzer_vi_ausf_e_hull_mg", true);
    mg_turret.ai.position_offset = [(-(67.0)), 17.0];
    z.ai.turrets.push(mg_turret);
    mg_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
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
    z.ai.vehicle_crew.push(role);
    z.ai.max_speed = 367.04;
    z.ai.max_offroad_speed = 177.6;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    z.bounding_circles.push([[0.0, 0.0], 45]);
    z.bounding_circles.push([[(-(43.0)), (-(0.47619047619047616))], 45]);
    z.bounding_circles.push([[51.80952380952381, (-(0.09523809523809534))], 45]);
    z.bounding_circles.push([[(-(80.47619047619047)), (-(37.61904761904762))], 10]);
    z.bounding_circles.push([[(-(80.47619047619047)), 35.238095238095234], 10]);
    z.bounding_circles.push([[81.9047619047619, (-(37.14285714285714))], 10]);
    z.bounding_circles.push([[82.85714285714285, 33.33333333333333], 10]);
    z.weight = 65000;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    // two Maybach HL 120 TRM, driving the electric transmission
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "maybach_hl120_trm_engine", false));
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "maybach_hl120_trm_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [75, 10];
    py_get(z.ai.engines, 1).ai.exhaust_position_offset = [75, (-(10))];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    for (b of py_range(10).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    z.ai.ammo_rack_capacity = 75;
    for (b of py_range(50).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "8.8cm_pak43_l71_magazine", false));
    }
    for (b of py_range(25).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "8.8cm_pak43_l71_magazine", false);
        world_builder.load_magazine(world, temp, "Sprgr_34_88_L71");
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
