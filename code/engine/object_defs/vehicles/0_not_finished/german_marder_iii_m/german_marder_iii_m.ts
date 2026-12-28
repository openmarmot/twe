import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_marder_iii_m")(function create(world: any, world_coords: any): any {
    let z: any;
    let main_turret: any;
    let role: any;
    let b: any;
    let temp: any;

    // Marder III Ausf. M, Sd.Kfz. 138. Placeholder sprites; not in squads yet.
    z = new WorldObject(world, ["marder_iii_m_chassis"], AIVehicle);
    z.name = "Marder III Ausf. M";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.requires_afv_training = true;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.open_top = true;
    py_set(z.ai.vehicle_armor, "top", [10, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [15, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [15, 20, 0]);
    py_set(z.ai.vehicle_armor, "rear", [15, 10, 0]);
    py_set(z.ai.passenger_compartment_armor, "top", [0, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.passenger_compartment_armor, "left", [10, 15, 0]);
    py_set(z.ai.passenger_compartment_armor, "right", [10, 15, 0]);
    py_set(z.ai.passenger_compartment_armor, "front", [15, 25, 0]);
    py_set(z.ai.passenger_compartment_armor, "rear", [10, 10, 0]);
    main_turret = world_builder.spawn_object(world, world_coords, "marder_iii_m_turret", true);
    z.ai.turrets.push(main_turret);
    main_turret.ai.vehicle = z;
    z.ai.radio = world_builder.spawn_object(world, world_coords, "radio_feldfu_b", false);
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = main_turret;
    role.seat_visible = true;
    role.seat_offset = [18, (-(8))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.is_radio_operator = true;
    role.radio = z.ai.radio;
    role.seat_visible = true;
    role.seat_rotation = 90;
    role.seat_offset = [22, 12];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_rotation = 90;
    role.seat_offset = [28, (-(12))];
    z.ai.vehicle_crew.push(role);
    z.ai.drivetrain = "tracked";
    z.ai.max_speed = 306.2;
    z.ai.max_offroad_speed = 131.2;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 80;
    z.bounding_circles.push([[(-(40.0)), 0.0], 30]);
    z.bounding_circles.push([[0.0, 0.0], 30]);
    z.bounding_circles.push([[40.0, 0.0], 30]);
    z.weight = 10500;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 114;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "praga_ac_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [20, 10];
    z.ai.engine_at_front = true;
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_6v", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "german_fuel_can", false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_medical, false));
    z.add_inventory(world_builder.get_random_from_list(world, world_coords, world_builder.list_consumables, false));
    z.rotation_angle = py_float(random.randint(0, 359));
    // 27 rounds: 20 PzGr. 39 and 7 Sprgr. 34
    z.ai.ammo_rack_capacity = 27;
    for (b of py_range(20).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "75mm_pak40_magazine", false));
    }
    for (b of py_range(7).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "75mm_pak40_magazine", false);
        world_builder.load_magazine(world, temp, "Sprgr_34_75_L48");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 1;
    z.ai.max_wheels = 8;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(2).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "panzer38t_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "panzer38t_wheel", false));
        z.ai.rear_left_wheels.push(world_builder.spawn_object(world, world_coords, "panzer38t_wheel", false));
        z.ai.rear_right_wheels.push(world_builder.spawn_object(world, world_coords, "panzer38t_wheel", false));
    }
    return z;
});
