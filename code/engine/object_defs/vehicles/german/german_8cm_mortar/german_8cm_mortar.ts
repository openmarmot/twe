/**
 * 
 * german_8cm_mortar object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_float } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_8cm_mortar")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let b: any;

    z = new WorldObject(world, ["mortar_base"], AIVehicle);
    z.name = "8cm Granatwerfer 34 Mortar System";
    z.is_vehicle = true;
    z.is_towable = false;
    turret = world_builder.spawn_object(world, world_coords, "german_8cm_mortar_turret", true);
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
    z.ai.max_speed = 20;
    z.ai.max_offroad_speed = 20;
    z.ai.open_top = true;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 50;
    z.bounding_circles.push([[0.0, 0.0], 25]);
    z.weight = 62;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.rotation_angle = py_float(random.randint(0, 359));
    z.ai.ammo_rack_capacity = 30;
    for (b of py_range(30).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "GrW34_magazine", false));
    }
    z.ai.max_wheels = 0;
    z.ai.max_spare_wheels = 0;
    return z;
});
