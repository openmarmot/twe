/**
 * 
 * german_jagdpanzer_iv object definition
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * Sd.Kfz. 162 with the 7.5 cm Pak 39 L/48. Not the Panzer IV/70.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_jagdpanzer_iv")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let mg_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // ref : https://tanks-encyclopedia.com/ww2/nazi_germany/jagdpanzer-iv.php
    // January-April 1944. May 1944 (chassis 320301) is german_jagdpanzer_iv_late.
    z = new WorldObject(world, ["jagdpanzer_iv_chassis"], AIVehicle);
    z.name = "Jagdpanzer IV";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    // vehicle_armor is the lower half. passenger_compartment_armor is the casemate.
    // lower nose 50 mm at 55 is about 87 mm line of sight.
    py_set(z.ai.vehicle_armor, "top", [10, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [30, 0, 5]);
    py_set(z.ai.vehicle_armor, "right", [30, 0, 5]);
    py_set(z.ai.vehicle_armor, "front", [50, 55, 0]);
    py_set(z.ai.vehicle_armor, "rear", [20, 11, 0]);
    // casemate front 60 mm at 50 is about 93 mm line of sight.
    // early casemate sides are 30 mm at 30. the May 1944 batch went to 40 mm.
    // casemate rear 30 mm at 10. roof 20 mm.
    py_set(z.ai.passenger_compartment_armor, "top", [20, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [20, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [30, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [30, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [60, 50, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [30, 10, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "jagdpanzer_iv_main_gun", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    // roof Rundumsfeuer MG 42. the sprite is the remote MG 34 mount.
    mg_turret = world_builder.spawn_object(world, world_coords, "remote_mg42_turret", true);
    z.ai.turrets.push(mg_turret);
    mg_turret.ai.vehicle = z;
    mg_turret.ai.position_offset = [6, 17];
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = main_turret;
    z.ai.vehicle_crew.push(role);
    // the loader fired the roof gun from inside. one seat does one job,
    // so this seat stays on the MG. the commander can take the Pak if the gunner is lost.
    role = new VehicleRole("loader", z);
    role.is_gunner = true;
    role.turret = mg_turret;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    z.ai.vehicle_crew.push(role);
    // same HL 120 and chassis family as the Panzer IV. shared road and off-road figures.
    z.ai.max_speed = 367.04;
    z.ai.max_offroad_speed = 177.6;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    // hull about 6 m long and 3.2 m wide. radius 42 is the width.
    z.bounding_circles.push([[(-(50.0)), 0.0], 42]);
    z.bounding_circles.push([[(-(18.0)), 0.0], 42]);
    z.bounding_circles.push([[14.0, 0.0], 42]);
    z.bounding_circles.push([[46.0, 0.0], 42]);
    z.weight = 24000;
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
    for (b of py_range(10).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    // 79 rounds. panzerjäger mix: Pzgr. 39, a few Pzgr. 40, the rest Sprgr. 34.
    z.ai.ammo_rack_capacity = 79;
    for (b of py_range(40).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "7.5cm_pak39_L48_magazine", false));
    }
    for (b of py_range(4).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "7.5cm_pak39_L48_magazine", false);
        world_builder.load_magazine(world, temp, "PzGr40_75_L48");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(35).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "7.5cm_pak39_L48_magazine", false);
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
