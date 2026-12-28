/**
 *
 * soviet_il_2 object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Ilyushin Il-2M3 two-seat late ground-attack aircraft. The game
 * already has the Ju 88 as a flyable airplane. Placeholder sprites
 * until the finished art lands. Stays in 0_not_finished and is not
 * added to squads. notes.txt: scale the top view by wingspan at
 * 8 pixels to a foot.
 */

import { py_float, py_get, py_set } from "../../../../../ts_compat/py_runtime.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AIVehicle } from "../../../../../ai/ai_vehicle.js";
import { VehicleRole } from "../../../../../engine/vehicle_role.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_il_2")(function create(world: any, world_coords: any): any {
    let z: any;
    let driver: any;
    let nose: any;
    let rear: any;
    let role: any;
    let mag: any;

    z = new WorldObject(world, ["soviet_il2_airframe"], AIVehicle);
    z.name = "Ilyushin Il-2M3";
    nose = world_builder.spawn_object(world, world_coords, "il2_nose_guns", true);
    z.ai.turrets.push(nose);
    nose.ai.vehicle = z;
    rear = world_builder.spawn_object(world, world_coords, "il2_rear_gun", true);
    z.ai.turrets.push(rear);
    rear.ai.vehicle = z;
    // Pilot flies and fires the fixed wing guns. AI crew code runs both
    // driver and gunner work when a role has both flags.
    driver = new VehicleRole("driver", z);
    driver.is_driver = true;
    driver.is_gunner = true;
    driver.turret = nose;
    z.ai.vehicle_crew.push(driver);
    role = new VehicleRole("rear_gunner", z);
    role.is_gunner = true;
    role.turret = rear;
    z.ai.vehicle_crew.push(role);
    // 414 km/h max. Ju 88 uses 4736 at about 470 km/h.
    z.ai.max_speed = 4172;
    z.ai.max_offroad_speed = 177.6;
    z.ai.stall_speed = 100;
    z.ai.rotation_speed = 50;
    z.ai.acceleration = 100;
    z.ai.max_rate_of_climb = 3;
    z.ai.throttle_zero = false;
    z.collision_radius = 190;
    py_set(z.ai.vehicle_armor, "top", [0, 0, 0]);
    py_set(z.ai.vehicle_armor, "bottom", [6, 0, 0]);
    py_set(z.ai.vehicle_armor, "left", [6, 0, 0]);
    py_set(z.ai.vehicle_armor, "right", [6, 0, 0]);
    py_set(z.ai.vehicle_armor, "front", [6, 0, 64]);
    py_set(z.ai.vehicle_armor, "rear", [12, 0, 0]);
    z.is_airplane = true;
    z.is_vehicle = true;
    z.rotation_angle = py_float(random.randint(0, 359));
    // Il-2M3 loaded weight. fuel mass is not added on top of this
    z.weight = 6260;
    z.drag_coefficient = 0.8;
    z.frontal_area = 6;
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    z.ai.fuel_tanks.push(world_builder.spawn_object(world, world_coords, "vehicle_fuel_tank", false));
    py_get(z.ai.fuel_tanks, 0).volume = 370;
    py_get(z.ai.fuel_tanks, 1).volume = 370;
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 0), "gas_80_octane");
    world_builder.fill_container(world, py_get(z.ai.fuel_tanks, 1), "gas_80_octane");
    z.ai.engines.push(world_builder.spawn_object(world, world_coords, "mikulin_am38f_engine", false));
    py_get(z.ai.engines, 0).ai.exhaust_position_offset = [(-(10)), 20];
    z.ai.batteries.push(world_builder.spawn_object(world, world_coords, "battery_vehicle_24v", false));
    // 2 x 150 VYa-23, 2 x 750 ShKAS, 150 UBT, plus one spare of each
    z.ai.ammo_rack_capacity = 8;
    z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "23mm_vya23_belt", false));
    z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "23mm_vya23_belt", false));
    z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "762mm_shkas_belt", false));
    z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "762mm_shkas_belt", false));
    z.ai.ammo_rack.push(world_builder.spawn_object(world, world_coords, "127mm_berezin_ub_belt", false));
    mag = world_builder.spawn_object(world, world_coords, "23mm_vya23_belt", false);
    world_builder.load_magazine(world, mag, "OZ_23_VYa23", true);
    z.ai.ammo_rack.push(mag);
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bomb_fab100", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bomb_fab100", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bomb_fab100", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "bomb_fab100", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "rocket_rs82", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "rocket_rs82", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "rocket_rs82", false));
    z.add_inventory(world_builder.spawn_object(world, world_coords, "rocket_rs82", false));
    return z;
});
