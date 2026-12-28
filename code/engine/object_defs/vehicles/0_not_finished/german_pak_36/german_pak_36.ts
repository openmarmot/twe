/**
 *
 * german_pak_36 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 3.7 cm PaK 36 L/45 towed anti-tank gun. 327 kg. Placeholder
 * sprites until the finished art lands. Stays in 0_not_finished
 * and is not added to squads. note.txt is the source plate.
 * Wheels are drawn on the carriage sprite, same as the leIG 18.
 */

import { py_float, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_pak_36")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let b: any;
    let temp: any;

    z = new WorldObject(world, ["pak36_carriage"], AIVehicle);
    z.name = "3.7 cm PaK 36";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_towed_gun = true;
    z.ai.requires_afv_training = false;
    // open carriage. the 5 mm shield lives on the turret.
    py_set(z.ai.vehicle_armor, "top", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [5, 28, 0]);
    py_set(z.ai.vehicle_armor, "rear", [0, 0, 0]);
    turret = world_builder.spawn_object(world, world_coords, "pak36_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    role.seat_visible = true;
    role.seat_offset = [11, 13];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = turret;
    role.seat_visible = true;
    role.seat_offset = [(-(8)), (-(10))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [(-(8)), 10];
    z.ai.vehicle_crew.push(role);
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "bicycle_pedals", false));
    // crew push, 327 kg. a step quicker than the 400 kg leIG 18 (95)
    z.ai.max_speed = 100;
    z.ai.max_offroad_speed = 100;
    z.ai.open_top = true;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 42;
    z.bounding_circles.push([[0.0, 0.0], 22]);
    z.weight = 327;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.rotation_angle = py_float(random.randint(0, 359));
    // 70 ready rounds: 42 Pzgr., 8 Pzgr. 40, 20 Sprgr. 18
    z.ai.ammo_rack_capacity = 70;
    for (b of py_range(42).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "37mm_pak36_magazine", false));
    }
    for (b of py_range(8).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "37mm_pak36_magazine", false);
        world_builder.load_magazine(world, temp, "Pzgr40_37_PaK36");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(20).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "37mm_pak36_magazine", false);
        world_builder.load_magazine(world, temp, "Sprgr18_37");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.max_wheels = 0;
    z.ai.max_spare_wheels = 0;
    return z;
});
