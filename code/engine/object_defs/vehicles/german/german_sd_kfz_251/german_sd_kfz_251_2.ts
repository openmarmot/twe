/**
 * 
 * german_sd_kfz_251/2 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_sd_kfz_251/2")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let b: any;

    z = world_builder.spawn_object(world, world_coords, "german_sd_kfz_251_base", false);
    z.name = "Sd.Kfz.251/2";
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.requires_afv_training = true;
    z.ai.is_transport = false;
    turret = world_builder.spawn_object(world, world_coords, "251_2_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    // note special indirect fire gunner role
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = turret;
    role.seat_visible = true;
    role.seat_offset = [48, 0];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.seat_visible = true;
    role.seat_rotation = 90;
    role.seat_offset = [34, 9];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_rotation = 270;
    role.seat_offset = [27, (-(9))];
    z.ai.vehicle_crew.push(role);
    z.ai.ammo_rack_capacity = 66;
    // mortar ammo
    for (b of py_range(66).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "GrW34_magazine", false));
    }
    return z;
});
