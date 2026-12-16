/**
 * 
 * german_sd_kfz_251/1 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_bool, py_eq } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_sd_kfz_251/1")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let passenger_positions: any;
    let passenger_rotation: any;
    let x: any;
    let b: any;
    let belt: any;

    // ref : https://tanks-encyclopedia.com/ww2/nazi_germany/sdkfz-251_hanomag.php
    z = world_builder.spawn_object(world, world_coords, "german_sd_kfz_251_base", false);
    z.name = "Sd.Kfz.251/1";
    turret = world_builder.spawn_object(world, world_coords, "sd_kfz_251_mg34_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = turret;
    role.seat_visible = true;
    role.seat_offset = [(-(3)), 0];
    z.ai.vehicle_crew.push(role);
    // commander for threat assessment / self-preservation (new commander AI behaviors)
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.seat_visible = false;
    z.ai.vehicle_crew.push(role);
    // assistant gunner / radio operator / etc
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_rotation = 90;
    role.seat_offset = [49, (-(3))];
    z.ai.vehicle_crew.push(role);
    passenger_positions = [[4, 10], [12, 10], [21, 10], [35, 10], [51, 10], [4, (-(10))], [12, (-(10))], [21, (-(10))], [35, (-(10))], [51, (-(10))]];
    passenger_rotation = [90, 90, 90, 90, 90, 270, 270, 270, 270, 270];
    for (x of py_range(9).toArray()) {
        role = new VehicleRole("passenger", z);
        role.is_passenger = true;
        role.seat_visible = true;
        role.seat_rotation = passenger_rotation.pop();
        role.seat_offset = passenger_positions.pop();
        z.ai.vehicle_crew.push(role);
    }
    // mg ammo (drums in old for this variant)
    for (b of py_range(11).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_drum_magazine", false));
    }
    // armor piercing belt
    if (py_bool(py_eq(random.randint(0, 1), 1))) {
        belt = world_builder.spawn_object(world, world_coords, "mg34_belt", false);
        world_builder.load_magazine(world, belt, "7.92x57_SMK");
        z.add_inventory(belt);
    }
    return z;
});
