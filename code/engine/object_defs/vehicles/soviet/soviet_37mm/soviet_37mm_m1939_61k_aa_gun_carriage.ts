/**
 * 
 * soviet_37mm_m1939_61k_aa_gun_carriage object definition
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * notes :
 * 37 mm M1939 (61-K) on the ZU-7 carriage.
 * Rack is 24 frag clips, 10 AP-T clips, and 2 BR-167P clips.
 * The splinter shield waits on the sprite. See note.txt.
 */

import { py_float, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_37mm_m1939_61k_aa_gun_carriage")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let b: any;
    let temp: any;

    z = new WorldObject(world, ["zu_7_carriage", "zu_7_carriage"], AIVehicle);
    z.name = "37mm M1939 61-K AA Gun Carriage";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_towed_gun = true;
    z.ai.requires_afv_training = false;
    py_set(z.ai.vehicle_armor, "top", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "rear", [0, 0, 0]);
    turret = world_builder.spawn_object(world, world_coords, "37mm_m1939_61k_turret", true);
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
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "bicycle_pedals", false));
    // crew push. about 9 km/h. heavier than the ZiS-3, so slower than that cap
    z.ai.max_speed = 65;
    z.ai.max_offroad_speed = 65;
    z.ai.open_top = true;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 50;
    z.bounding_circles.push([[0.0, 0.0], 40]);
    z.weight = 2100;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.rotation_angle = py_float(random.randint(0, 359));
    // 24 frag, 10 AP-T, 2 BR-167P. the gun starts with one more frag clip
    z.ai.ammo_rack_capacity = 36;
    for (b of py_range(24).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "37mm_m1939_k61_magazine", false));
    }
    for (b of py_range(10).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "37mm_m1939_k61_magazine", false);
        world_builder.load_magazine(world, temp, "37x252_AP-T");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(2).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "37mm_m1939_k61_magazine", false);
        world_builder.load_magazine(world, temp, "37x252_APCR");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 1;
    // all four wheels are on the front lists. a rear minimum with no rear
    // wheels disables the gun on the first wheel hit
    z.ai.min_wheels_per_side_rear = 0;
    z.ai.max_wheels = 4;
    z.ai.max_spare_wheels = 0;
    for (b of py_range(2).toArray()) {
        z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "gun_carriage_wheel", false));
        z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "gun_carriage_wheel", false));
    }
    return z;
});
