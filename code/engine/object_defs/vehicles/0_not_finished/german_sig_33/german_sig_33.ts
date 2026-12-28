/**
 *
 * german_sig_33 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 15 cm sIG 33 L/11.4 towed heavy infantry gun. 1750 kg.
 * Placeholder sprites until the finished art lands. Stays in
 * 0_not_finished and is not added to squads. notes.txt: top
 * view scaled by width at 8 pixels to a foot. Reuses the
 * Grille Ausf. H 150mm_sig33 gun and Igr. 38 / Igr. 39 rounds.
 */

import { py_float, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_sig_33")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let b: any;
    let temp: any;

    z = new WorldObject(world, ["sig33_carriage"], AIVehicle);
    z.name = "15 cm sIG 33";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_towed_gun = true;
    z.ai.requires_afv_training = false;
    py_set(z.ai.vehicle_armor, "top", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [5, 18, 0]);
    py_set(z.ai.vehicle_armor, "rear", [0, 0, 0]);
    turret = world_builder.spawn_object(world, world_coords, "sig33_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    role.seat_visible = true;
    role.seat_offset = [13, 16];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = turret;
    role.seat_visible = true;
    role.seat_offset = [(-(9)), (-(11))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [(-(9)), 11];
    z.ai.vehicle_crew.push(role);
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "bicycle_pedals", false));
    // crew push, 1750 kg. between the 1400 kg Pak 40 (75) and the 2100 kg 61-K (65)
    z.ai.max_speed = 70;
    z.ai.max_offroad_speed = 70;
    z.ai.open_top = true;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 55;
    z.bounding_circles.push([[0.0, 0.0], 28]);
    z.weight = 1750;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.rotation_angle = py_float(random.randint(0, 359));
    // 36 ready rounds: 28 Igr. 38 HE and 8 Igr. 39 Hl/A HEAT
    z.ai.ammo_rack_capacity = 36;
    for (b of py_range(28).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "150mm_sig33_magazine", false));
    }
    for (b of py_range(8).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "150mm_sig33_magazine", false);
        world_builder.load_magazine(world, temp, "Igr_39_HlA_150");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.max_wheels = 0;
    z.ai.max_spare_wheels = 0;
    return z;
});
