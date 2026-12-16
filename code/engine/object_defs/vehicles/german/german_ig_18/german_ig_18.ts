/**
 * 
 * german_ig_18 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * notes :
 * 7.5 cm le.IG 18 in firing order. 400 kg. The wheels are drawn on
 * the chassis sprite, so this piece has no separate wheel objects.
 * Crew push it. The trail, axle, and spade stay with the chassis.
 * The shield, barrel, and cradle are the turret.
 */

import { py_float, py_set } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_ig_18")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let _: any;
    let temp: any;

    z = new WorldObject(world, ["ig18_chassis"], AIVehicle);
    z.name = "7.5 cm leIG 18";
    z.is_vehicle = true;
    z.is_towable = true;
    z.ai.is_towed_gun = true;
    z.ai.requires_afv_training = false;
    // low hits land here. the lower front apron is the same shield
    // face as the turret, 4 mm at 15 degrees. the trail and wheels
    // are open, so the sides stay at zero.
    py_set(z.ai.vehicle_armor, "top", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [4, 15, 0]);
    py_set(z.ai.vehicle_armor, "rear", [0, 0, 0]);
    turret = world_builder.spawn_object(world, world_coords, "ig18_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    // seats are a first placement. nudge them in image_tool.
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
    // crew push, 400 kg. the 1120 kg ZiS-3 is 85. this is a step quicker.
    z.ai.max_speed = 95;
    z.ai.max_offroad_speed = 95;
    z.ai.open_top = true;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 40;
    z.bounding_circles.push([[(-(18)), 0.0], 25]);
    z.weight = 400;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.rotation_angle = py_float(random.randint(0, 359));
    // 20 HE and 4 HEAT beside the breech round. a limber would carry more.
    z.ai.ammo_rack_capacity = 24;
    for (_ of py_range(20).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "75mm_leig18_magazine", false));
    }
    for (_ of py_range(4).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "75mm_leig18_magazine", false);
        world_builder.load_magazine(world, temp, "Igr_38_HlA");
        z.ai.ammo_rack.push(temp);
    }
    // wheels are painted on ig18_chassis.png
    z.ai.max_wheels = 0;
    z.ai.max_spare_wheels = 0;
    return z;
});
