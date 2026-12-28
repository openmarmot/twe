/**
 *
 * german_flakzwilling_43 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 3.7 cm Flakzwilling 43 L/57 twin towed AA gun. Placeholder sprites
 * until the finished art lands. Stays in 0_not_finished and is not
 * added to squads. Scale the top view by width at 8 pixels to a foot.
 */

import { py_float, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_flakzwilling_43")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let b: any;
    let temp: any;

    z = new WorldObject(world, ["flakzwilling_43_carriage"], AIVehicle);
    z.name = "3.7 cm Flakzwilling 43";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_towed_gun = true;
    z.ai.requires_afv_training = false;
    py_set(z.ai.vehicle_armor, "top", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [10, 15, 0]);
    py_set(z.ai.vehicle_armor, "right", [10, 15, 0]);
    py_set(z.ai.vehicle_armor, "front", [10, 15, 0]);
    py_set(z.ai.vehicle_armor, "rear", [0, 0, 0]);
    turret = world_builder.spawn_object(world, world_coords, "flakzwilling_43_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    role.seat_visible = true;
    role.seat_offset = [13, 20];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = turret;
    role.seat_visible = true;
    role.seat_offset = [7, (-(9))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.seat_visible = true;
    role.seat_offset = [13, 15];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [(-10), 12];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("loader", z);
    role.seat_visible = true;
    role.seat_offset = [(-14), (-8)];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("ammunition_handler", z);
    role.seat_visible = true;
    role.seat_offset = [16, (-6)];
    z.ai.vehicle_crew.push(role);
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "bicycle_pedals", false));
    // crew push, 2780 kg. heavier than the 2100 kg 61-K
    z.ai.max_speed = 50;
    z.ai.max_offroad_speed = 50;
    z.ai.open_top = true;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 60;
    z.bounding_circles.push([[0.0, 0.0], 30]);
    z.weight = 2780;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.rotation_angle = py_float(random.randint(0, 359));
    // 96 rounds ready: 8 HE, 3 APHE, 1 APCR 8-round clips
    z.ai.ammo_rack_capacity = 12;
    for (b of py_range(3).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "37mm_flakzwilling43_magazine", false));
    }
    for (b of py_range(8).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "37mm_flakzwilling43_magazine", false);
        world_builder.load_magazine(world, temp, "Sprgr18_37_Flak43");
        z.ai.ammo_rack.push(temp);
    }
    temp = world_builder.spawn_object(world, world_coords, "37mm_flakzwilling43_magazine", false);
    world_builder.load_magazine(world, temp, "Pzgr40_37_Flak43");
    z.ai.ammo_rack.push(temp);
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 0;
    z.ai.max_wheels = 4;
    z.ai.max_spare_wheels = 0;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "flakzwilling_43_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "flakzwilling_43_wheel", false));
    return z;
});
