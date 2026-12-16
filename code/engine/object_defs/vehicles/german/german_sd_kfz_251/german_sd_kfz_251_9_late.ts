/**
 * 
 * german_sd_kfz_251/9_late object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_bool, py_eq } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_sd_kfz_251/9_late")(function create(world: any, world_coords: any): any {
    let z: any;
    let turret: any;
    let role: any;
    let b: any;
    let belt: any;
    let temp: any;

    z = world_builder.spawn_object(world, world_coords, "german_sd_kfz_251_base", false);
    z.name = "Sd.Kfz.251/9 (late) Stummel";
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.requires_afv_training = true;
    z.ai.is_transport = false;
    turret = world_builder.spawn_object(world, world_coords, "251_9_late_turret", true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = turret;
    role.seat_visible = true;
    role.seat_offset = [17, 0];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.seat_visible = true;
    role.seat_rotation = 90;
    role.seat_offset = [24, 10];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_rotation = 90;
    role.seat_offset = [12, 10];
    z.ai.vehicle_crew.push(role);
    for (b of py_range(10).toArray()) {
        z.add_inventory(world_builder.spawn_object(world, world_coords, "mg34_belt", false));
    }
    // armor piercing belt
    if (py_bool(py_eq(random.randint(0, 1), 1))) {
        belt = world_builder.spawn_object(world, world_coords, "mg34_belt", false);
        world_builder.load_magazine(world, belt, "7.92x57_SMK");
        z.add_inventory(belt);
    }
    z.ai.ammo_rack_capacity = 52;
    // 1944 Stummel load: mostly HE, a few K.Gr.rot Pz, and Gr.38 Hl/C
    for (b of py_range(32).toArray()) {
        z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "75mm_kwk37_l24_magazine", false));
    }
    for (b of py_range(8).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "75mm_kwk37_l24_magazine", false);
        world_builder.load_magazine(world, temp, "KGr_rot_Pz_L24");
        z.ai.ammo_rack.push(temp);
    }
    for (b of py_range(12).toArray()) {
        temp = world_builder.spawn_object(world, world_coords, "75mm_kwk37_l24_magazine", false);
        world_builder.load_magazine(world, temp, "HL_Gr_38C_L24");
        z.ai.ammo_rack.push(temp);
    }
    return z;
});
