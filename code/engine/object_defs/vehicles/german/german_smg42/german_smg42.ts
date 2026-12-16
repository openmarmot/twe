/**
 * 
 * german_smg42 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_bool, py_eq, py_float } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_smg42")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let b: any;
    let belt: any;

    // ref : https://tanks-encyclopedia.com/ww2/nazi_germany/sdkfz-251_hanomag.php
    z = new WorldObject(world, ["smg42_base"], AIVehicle);
    z.name = "Schweres MG42 on Lafette mount";
    z.is_vehicle = true;
    z.is_towable = false;
    turret = world_builder.spawn_object(world, world_coords, "smg42_turret", true);
    turret.ai.position_offset = [0, 0];
    turret.ai.rotation_range = [(-(30)), 30];
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    role.seat_visible = true;
    role.seat_offset = [28.8, 20.0];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = turret;
    role.seat_visible = true;
    role.seat_offset = [19.6, (-(0.4))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.seat_visible = true;
    role.seat_offset = [27.6, (-(28.0))];
    z.ai.vehicle_crew.push(role);
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "bicycle_pedals", false));
    // crew push, 32 kg on the Lafette. about 12 km/h. a smaller cut than the field guns
    z.ai.max_speed = 90;
    z.ai.max_offroad_speed = 90;
    z.ai.open_top = true;
    // rotation speeds under 40 seem to cause the ai to lose control
    z.ai.rotation_speed = 40.0;
    z.collision_radius = 50;
    z.bounding_circles.push([[0.0, 0.0], 25]);
    // MG 42 plus the Lafette 42. the old 1400 was the Pak 40 carriage
    z.weight = 32;
    z.drag_coefficient = 0.9;
    z.frontal_area = 5;
    z.rotation_angle = py_float(random.randint(0, 359));
    z.ai.ammo_rack_capacity = 30;
    // mg ammo
    for (b of py_range(10).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    // armor piercing belt
    if (py_bool(py_eq(random.randint(0, 1), 1))) {
        belt = world_builder.spawn_object(world, world_coords, "mg34_belt", false);
        world_builder.load_magazine(world, belt, "7.92x57_SMK");
        z.add_inventory(belt);
    }
    z.ai.max_wheels = 0;
    z.ai.max_spare_wheels = 0;
    return z;
});
