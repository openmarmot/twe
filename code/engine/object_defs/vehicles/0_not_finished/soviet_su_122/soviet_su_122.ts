/**
 *
 * soviet_su_122 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * SU-122. 122 mm M-30S howitzer on the T-34 hull. Production ended
 * in 1943; a few were still in units in 1945. Placeholder sprites
 * until the finished art lands. Stays in 0_not_finished and is not
 * added to squads.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_su_122")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // SU-122. Placeholder sprites; not in squads yet.
    // notes.txt: scale the top view by width, 8 pixels to a foot.
    z = new WorldObject(world, ["su_122_chassis"], AIVehicle);
    z.name = "SU-122";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = false;
    // [armor in mm, angle in degrees with 0 being vertical, spaced armor in mm]
    // vehicle_armor is the T-34 hull. passenger_compartment_armor is the casemate.
    py_set(z.ai.vehicle_armor, "top", [20, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [20, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [45, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [45, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [45, 60, 0]);
    py_set(z.ai.vehicle_armor, "rear", [45, 45, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [20, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [20, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [45, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [45, 30, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [45, 50, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [45, 40, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "su_122_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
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
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    z.ai.vehicle_crew.push(role);
    // 55 km/h on the road, 25 km/h cross-country. 1 km/h = 7.291 game units/s.
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 401.0;
    z.ai.max_offroad_speed = 182.3;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 100;
    // hull about 5.93 m long and 3.00 m wide. radius 39 is the half-width.
    z.bounding_circles.push([[(-(54.0)), 0.0], 39]);
    z.bounding_circles.push([[(-(18.0)), 0.0], 39]);
    z.bounding_circles.push([[18.0, 0.0], 39]);
    z.bounding_circles.push([[54.0, 0.0], 39]);
    z.weight = 30900;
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
    // 40 rounds: 34 OF-462 HE and 6 BP-460A HEAT
    z.ai.ammo_rack_capacity = 40;
    for (b of py_range(34).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "122mm_m30s_magazine", false));
    }
    for (b of py_range(6).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "122mm_m30s_magazine", false);
        world_builder.load_magazine(world, temp, "BP_460A_122");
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
