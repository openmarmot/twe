/**
 *
 * german_flak_18 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 8.8 cm Flak 18 / 36 L/56 on the cruciform carriage. 5050 kg.
 * Placeholder sprites until the finished art lands. Stays in
 * 0_not_finished and is not added to squads. notes.txt: top of
 * the gun on its cruciform, scaled by width at 8 pixels to a
 * foot. Reuses the KwK 36 L/56 rounds.
 */

import { py_float, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_flak_18")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let b: any;
    let temp: any;

    z = new WorldObject(world, ["flak18_carriage"], AIVehicle);
    z.name = "8.8 cm Flak 18";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_towed_gun = true;
    z.ai.requires_afv_training = false;
    py_set(z.ai.vehicle_armor, "top", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [10, 18, 0]);
    py_set(z.ai.vehicle_armor, "rear", [0, 0, 0]);
    turret = world_builder.spawn_object(world, world_coords, "flak18_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    role.seat_visible = true;
    role.seat_offset = [16, 22];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = turret;
    role.seat_visible = true;
    role.seat_offset = [8, (-(12))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [14, 16];
    z.ai.vehicle_crew.push(role);
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "bicycle_pedals", false));
    // crew push, 5050 kg. slower than the 2100 kg 61-K (65)
    z.ai.max_speed = 45;
    z.ai.max_offroad_speed = 45;
    z.ai.open_top = true;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 70;
    z.bounding_circles.push([[0.0, 0.0], 40]);
    z.weight = 5050;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.rotation_angle = py_float(random.randint(0, 359));
    // 72 ready rounds: 44 Pzgr. 39, 4 Pzgr. 40, 24 Sprgr.
    z.ai.ammo_rack_capacity = 72;
    for (b of py_range(44).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "8.8cm_flak18_magazine", false));
    }
    for (b of py_range(4).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "8.8cm_flak18_magazine", false);
        world_builder.load_magazine(world, temp, "PzGr40_88_L56");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(24).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "8.8cm_flak18_magazine", false);
        world_builder.load_magazine(world, temp, "Sprgr_34_88_L56");
        z.ai.ammo_rack.push(temp);
    }
    // cruciform firing position. wheels are off and painted out.
    z.ai.max_wheels = 0;
    z.ai.max_spare_wheels = 0;
    return z;
});
