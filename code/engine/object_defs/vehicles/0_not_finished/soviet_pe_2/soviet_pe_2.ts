/**
 *
 * soviet_pe_2 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Petlyakov Pe-2 dive bomber. Placeholder sprites until the finished
 * art lands. Stays in 0_not_finished and is not added to squads.
 * notes.txt: scale the top view by wingspan at 8 pixels to a foot.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_pe_2")(function create(world: any, world_coords: any): any {
    let z: any;
    let driver: any;
    let nose: any;
    let dorsal: any;
    let ventral: any;
    let waist: any;
    let role: any;

    z = new WorldObject(world, ["soviet_pe2_airframe"], AIVehicle);
    z.name = "Petlyakov Pe-2";
    nose = world_builder.spawn_object(world, world_coords, "pe2_nose_guns", true);
    z.ai.turrets.push(nose);
    nose.ai.vehicle = z;
    dorsal = world_builder.spawn_object(world, world_coords, "pe2_dorsal_gun", true);
    z.ai.turrets.push(dorsal);
    dorsal.ai.vehicle = z;
    ventral = world_builder.spawn_object(world, world_coords, "pe2_ventral_gun", true);
    z.ai.turrets.push(ventral);
    ventral.ai.vehicle = z;
    waist = world_builder.spawn_object(world, world_coords, "pe2_waist_gun", true);
    z.ai.turrets.push(waist);
    waist.ai.vehicle = z;
    // Pilot flies and fires the fixed nose guns.
    driver = new VehicleRole("driver", z);
    driver.is_driver = true;
    driver.is_gunner = true;
    driver.turret = nose;
    z.ai.vehicle_crew.push(driver);
    role = new VehicleRole("navigator", z);
    role.is_gunner = true;
    role.turret = dorsal;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("radio_operator", z);
    role.is_gunner = true;
    role.is_radio_operator = true;
    role.turret = ventral;
    z.ai.vehicle_crew.push(role);
    role = new VehicleRole("waist_gunner", z);
    role.is_gunner = true;
    role.turret = waist;
    z.ai.vehicle_crew.push(role);
    // 540 km/h max. Ju 88 uses 4736 at about 470 km/h.
    z.ai.max_speed = 5441;
    z.ai.max_offroad_speed = 177.6;
    z.ai.stall_speed = 100;
    z.ai.rotation_speed = 50;
    z.ai.acceleration = 100;
    z.ai.max_rate_of_climb = 3;
    z.ai.throttle_zero = false;
    z.collision_radius = 220;
    py_set(z.ai.vehicle_armor, "top", [9, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [9, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [9, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [9, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [13, 0, 0]);
    py_set(z.ai.vehicle_armor, "rear", [9, 0, 0]);
    z.is_airplane = true;
    z.is_vehicle = true;
    z.rotation_angle = py_float(random.randint(0, 359));
    // Pe-2 normal loaded weight. fuel mass is not added on top of this
    z.weight = 7536;
    z.drag_coefficient = 0.8;
    z.frontal_area = 6;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 375;
    py_get(z.ai.fuel_tanks, 1).volume = 375;
    py_get(z.ai.fuel_tanks, 2).volume = 375;
    py_get(z.ai.fuel_tanks, 3).volume = 375;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 1), "gas_80_octane");
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 2), "gas_80_octane");
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 3), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "klimov_m105pf_engine", false));
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "klimov_m105pf_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [(-(10)), 65];
    py_get(z.ai.engines, 1).ai.exhaust_position_offset = [(-(10)), (-(75))];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_24v", false));
    // 150 UB, 450 ShKAS, 200+200 UBT, 225 waist ShKAS, plus spare UB/ShKAS
    z.ai.ammo_rack_capacity = 7;
    z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "127mm_berezin_ub_belt", false));
    z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "762mm_shkas_belt_450", false));
    z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "127mm_berezin_ubt_belt", false));
    z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "127mm_berezin_ubt_belt", false));
    z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "762mm_shkas_belt_225", false));
    z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "127mm_berezin_ub_belt", false));
    z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "762mm_shkas_belt_450", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bomb_fab250", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bomb_fab250", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bomb_fab250", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bomb_fab250", false));
    return z;
});
