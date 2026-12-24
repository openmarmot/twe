/**
 * 
 * elefant_turret object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("elefant_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["elefant_turret"], AITurret);
    z.name = "Elefant Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_sfl_zf_1a", false);
    z.is_turret = true;
    z.collision_radius = 8;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 1;
    py_set(z.ai.turret_armor, "top", [20, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [20, 0, 0]);
    py_set(z.ai.turret_armor, "left", [200, 0, 0]);
    py_set(z.ai.turret_armor, "right", [200, 0, 0]);
    py_set(z.ai.turret_armor, "front", [200, 0, 10]); // has a odd spaced front plate
    py_set(z.ai.turret_armor, "rear", [200, 0, 0]);
    z.ai.position_offset = [0, 0];
    z.ai.rotation_range = [(-(14)), 14];
    z.ai.rotation_speed = 3; // handwheel, heavy gun
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "8.8cm_pak43_l71", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(100.0)), 1.0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 23;
    z.ai.coaxial_weapon_reload_speed = 10;
    z.no_save = true;
    return z;
});
