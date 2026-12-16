/**
 * 
 * soviet_zis_3 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * notes :
 * The divisional gun is two spawn identities on the same carriage.
 * soviet_zis_3_artillery carries 5 BR-350B, 1 solid 76x385_AP, and 24 HE
 * and starts laid for indirect fire. soviet_zis_3_antitank carries 18 BR-350B,
 * 4 solid 76x385_AP, and 8 HE and starts in direct fire. Both keep indirect
 * fire available. The T-34-76 still uses 76mm_m1940_f34 and is not part of this split.
 */

import { py_float, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export function _build(world: any, world_coords: any, display_name: any, ap_b_rounds: any, ap_sp_rounds: any, he_rounds: any, indirect_fire_mode: any) {
    // Shared ZiS-3 carriage. BR-350B is the usual AP, 76x385_AP is solid shot, OF-350M is HE.
    let z: any;
    let turret: any;
    let role: any;
    let b: any;
    let temp: any;

    z = new WorldObject(world, ["zis_3_carriage"], AIVehicle);
    z.name = display_name;
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_towed_gun = true;
    z.ai.requires_afv_training = false;
    py_set(z.ai.vehicle_armor, "top", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [6, 22, 0]);
    py_set(z.ai.vehicle_armor, "right", [6, 22, 0]);
    py_set(z.ai.vehicle_armor, "front", [6, 36, 0]);
    py_set(z.ai.vehicle_armor, "rear", [0, 0, 0]);
    turret = world_builder.spawn_object(world, world_coords, "soviet_zis_3_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    // turret defaults to indirect. antitank guns start ready to shoot what they can see
    turret.ai.primary_weapon.ai.indirect_fire_mode = indirect_fire_mode;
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
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_offset = [13, 15];
    z.ai.vehicle_crew.push(role);
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "bicycle_pedals", false));
    // crew push, 1120 kg. about 11.5 km/h. the 2100 kg 61-K is 65
    z.ai.max_speed = 85;
    z.ai.max_offroad_speed = 85;
    z.ai.open_top = true;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 50;
    z.bounding_circles.push([[0.0, 0.0], 25]);
    // combat weight of the piece. 1400 was the Pak 40 carriage
    z.weight = 1120;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.rotation_angle = py_float(random.randint(0, 359));
    z.ai.ammo_rack_capacity = ((ap_b_rounds + ap_sp_rounds) + he_rounds);
    for (b of py_range(ap_b_rounds).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "76mm_m1940_f34_magazine", false));
    }
    for (b of py_range(ap_sp_rounds).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "76mm_m1940_f34_magazine", false);
        world_builder.load_magazine(world, temp, "76x385_AP");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(he_rounds).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "76mm_m1940_f34_magazine", false);
        world_builder.load_magazine(world, temp, "OF-350M");
        z.ai.ammo_rack.push(temp);
    }
    z.ai.min_wheels_per_side_front = 1;
    z.ai.min_wheels_per_side_rear = 0;
    z.ai.max_wheels = 4;
    z.ai.max_spare_wheels = 0;
    z.ai.front_left_wheels.push(world_builder.spawn_object(world, world_coords, "pak_wheel", false));
    z.ai.front_right_wheels.push(world_builder.spawn_object(world, world_coords, "pak_wheel", false));
    return z;
}
export const create_artillery = register_object("soviet_zis_3_artillery")(function create_artillery(world: any, world_coords: any): any {
    // Divisional battery load. Mostly OF-350M, starts in indirect fire.
    return _build(world, world_coords, "ZiS-3 76mm Artillery", 5, 1, 24, true);
});
export const create_antitank = register_object("soviet_zis_3_antitank")(function create_antitank(world: any, world_coords: any): any {
    // Antitank battery load. Mostly BR-350B, starts in direct fire.
    return _build(world, world_coords, "ZiS-3 76mm Antitank", 18, 4, 8, false);
});
