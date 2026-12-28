/**
 *
 * kv_85_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Cast IS-1 turret on the KV-85. The barrel sprite points up.
 * Pivot is the turret ring, at the center of kv_85_turret.png.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("kv_85_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["kv_85_turret"], AITurret);
    z.name = "KV-85 Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tsh_16", false);
    z.is_turret = true;
    z.collision_radius = 32;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 2;
    py_set(z.ai.turret_armor, "top", [30, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [30, 0, 0]);
    py_set(z.ai.turret_armor, "left", [100, 15, 0]);
    py_set(z.ai.turret_armor, "right", [100, 15, 0]);
    py_set(z.ai.turret_armor, "front", [100, 15, 0]);
    py_set(z.ai.turret_armor, "rear", [100, 15, 0]);
    z.ai.position_offset = [(-(8)), 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 12;
    // D-5T. same 85 mm family and magazine as the SU-85 D-5S.
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "85mm_d_5s", false);
    z.ai.primary_weapon.name = "85mm D-5T";
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(147)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.coaxial_weapon = world_builder.spawn_object(world, world_coords, "dtm", false);
    z.ai.coaxial_weapon.ai.equipper = z;
    z.ai.coaxial_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 22;
    z.ai.coaxial_weapon_reload_speed = 10;
    z.no_save = true;
    return z;
});
