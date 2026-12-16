/**
 * 
 * soviet_su_76 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * SU-76M with a closed fighting compartment. The usual SU-76M was open.
 * Some late vehicles carried a thin roof, and the sprite here has one.
 * Sprites: su_76_chassis.png and su_76_gun.png.
 * The gun is the ZiS-3, same rounds and ballistics as 76mm_m1940_f34.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_su_76")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // ref : Osprey SU-76M; hull width in notes.txt is 2714 mm
    z = new WorldObject(world, ["su_76_chassis"], AIVehicle);
    z.name = "SU-76";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    // closed top. most SU-76M were open. this sprite has a roof, and some
    // late vehicles did too: a 4 mm factory trial, a 6 mm early-series roof,
    // or about 10 mm of field boiler plate. grenades do not fall inside.
    z.ai.open_top = false;
    z.ai.passenger_compartment_ammo_racks = true;
    // angles are degrees from vertical. low hits use the hull.
    // lower nose 30 mm at 30 is about 35 mm line of sight.
    // hull sides are the T-70 plate, thinned to 15 mm. rear 15 mm at 30.
    // engine deck and floor are 7 mm.
    py_set(z.ai.vehicle_armor, "top", [7, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [7, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [30, 30, 0]);
    py_set(z.ai.vehicle_armor, "rear", [15, 30, 0]);
    // high hits. upper glacis 25 mm at 60 is about 50 mm line of sight.
    // the casemate face behind it is 25 mm at 25 and is not its own zone.
    // casemate sides 10 mm at 20. casemate rear 15 mm.
    // casemate roof is 6 mm, the early roofed fighting compartment.
    py_set(z.ai.passenger_compartment_armor, "top", [6, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [7, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [10, 20, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [10, 20, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [25, 60, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [15, 0, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "su_76_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    // crew of four. no hull machine gun. the driver sits front left.
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = main_turret;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    z.ai.vehicle_crew.push(role);
    // 45 km/h on the road. 1 mph = 11.84 game units/s.
    // cross-country average is about 21 km/h. the T-70 cap is 177.6.
    z.ai.max_speed = 331.0;
    z.ai.max_offroad_speed = 160.0;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    // hull sprite is about 144 px long and 74 px wide, centered.
    // radius 37 is the half-width. local -x is the front.
    z.bounding_circles.push([[(-(36.0)), 0.0], 37]);
    z.bounding_circles.push([[(-(12.0)), 0.0], 37]);
    z.bounding_circles.push([[12.0, 0.0], 37]);
    z.bounding_circles.push([[36.0, 0.0], 37]);
    // 10.6 tonnes open. a thin roof added about 200 kg.
    z.weight = 10800;
    z.drag_coefficient = 0.9;
    z.frontal_area = 4;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    // real tanks were about 412 liters. the game tank uses the shared 114.
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    // GAZ-203: two GAZ-202 gasoline sixes, 70 hp each, mounted on the right.
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "gaz_202_engine", false));
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "gaz_202_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [(-(15)), 28];
    py_get(z.ai.engines, 1).ai.exhaust_position_offset = [5, 28];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 60 rounds. infantry-support mix: mostly OF-350M, then BR-350B, a few solid.
    z.ai.ammo_rack_capacity = 60;
    for (b of py_range(36).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "76mm_m1940_f34_magazine", false);
        world_builder.load_magazine(world, temp, "OF-350M");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(20).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "76mm_m1940_f34_magazine", false));
    }
    for (b of py_range(4).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "76mm_m1940_f34_magazine", false);
        world_builder.load_magazine(world, temp, "76x385_AP");
        z.ai.ammo_rack.push(temp);
    }
    // six road wheels a side, same wheel object the T-70 uses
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
