/**
 * 
 * german_sd_kfz_251/21 object definition
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * notes :
 * mittlerer Schützenpanzerwagen (Drilling MG 151), Gerät 921.
 * Production from August 1944. Early guns were MG 151/15. Later guns were
 * MG 151/20 after 15mm ammunition was dropped.
 * US report: 3,000 rounds in belts. In 6, 28 September 1944, authorized
 * 325 AP and 2,675 incendiary for the 15mm. Belts here are 200 rounds, so
 * the AP stash is three belts rather than 325 loose rounds.
 * Crew 5. The compartment holds the mount and the ammunition.
 */

import { py_bool, py_get, py_iter } from "../../../../../ts_compat/py_runtime.js";
import { py_range } from "../../../../../ts_compat/python_semantics.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export function _add_belts(world: any, world_coords: any, vehicle: any, belt_id: any, projectile: any, count: any) {
    let _: any;
    let belt: any;

    for (_ of py_range(count).toArray()) {
        belt = world_builder.spawn_object(world, world_coords, belt_id, false);
        if (py_bool((projectile !== null))) {
            world_builder.load_magazine(world, belt, projectile, true);
        }
        vehicle.ai.ammo_rack.push(belt);
    }
}
export function _load_guns(world: any, vehicle: any, projectile: any) {
    let barrel: any;

    for (barrel of py_iter(py_get(vehicle.ai.turrets, 0).ai.primary_weapon.ai.barrels)) {
        world_builder.load_magazine(world, barrel.ai.magazine, projectile, true);
    }
}
export function _create(world: any, world_coords: any, name: any, turret_id: any, belt_id: any, he_round: any, special: any) {
    let z: any;
    let turret: any;
    let role: any;

    z = world_builder.spawn_object(world, world_coords, "german_sd_kfz_251_base", false);
    z.name = name;
    // wardrawings combat weight for the Ausf. D Drilling
    z.weight = 8800;
    z.ai.passenger_compartment_ammo_racks = true;
    z.ai.requires_afv_training = true;
    z.ai.is_transport = false;
    turret = world_builder.spawn_object(world, world_coords, turret_id, true);
    z.ai.turrets.push(turret);
    turret.ai.vehicle = z;
    role = new VehicleRole("driver", z);
    role.is_driver = true;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("gunner", z);
    role.is_gunner = true;
    role.turret = turret;
    role.seat_visible = true;
    role.seat_offset = [34, 0];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("commander", z);
    role.is_commander = true;
    role.seat_visible = true;
    role.seat_rotation = 90;
    role.seat_offset = [26, 12];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("assistant_gunner", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_rotation = 270;
    role.seat_offset = [26, (-(12))];
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("loader", z);
    role.is_assistant_gunner = true;
    role.seat_visible = true;
    role.seat_rotation = 270;
    role.seat_offset = [42, (-(12))];
    z.ai.vehicle_crew.push(role);
    // 3,000 rounds: 3 belts on the guns, 12 in the rack.
    // the guns start on the thin-walled round. AP is in the rack.
    _load_guns(world, z, he_round);
    _add_belts(world, world_coords, z, belt_id, null, 3);
    if (py_bool((special !== null))) {
        _add_belts(world, world_coords, z, belt_id, special, 1);
        _add_belts(world, world_coords, z, belt_id, he_round, 8);
    } else {
        _add_belts(world, world_coords, z, belt_id, he_round, 9);
    }
    z.ai.ammo_rack_capacity = 12;
    return z;
}
export const create = register_object("german_sd_kfz_251/21")(function create(world: any, world_coords: any): any {
    // MG 151/20. The later production gun.
    // default belt is 20x82_Pzgr, so the three AP belts need no reload call.
    return _create(world, world_coords, "Sd.Kfz.251/21", "251_21_turret", "mg151_20_belt", "20x82_M-Geschoss", "20x82_Pzsprgr");
});
export const create_15 = register_object("german_sd_kfz_251/21_15")(function create_15(world: any, world_coords: any): any {
    // MG 151/15. The early production gun.
    return _create(world, world_coords, "Sd.Kfz.251/21 (15mm)", "251_21_15_turret", "mg151_15_belt", "15x96_HE", null);
});
