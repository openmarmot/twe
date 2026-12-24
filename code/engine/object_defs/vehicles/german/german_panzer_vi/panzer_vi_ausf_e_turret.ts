/**
 * 
 * panzer_vi_ausf_e_turret object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("panzer_vi_ausf_e_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["panzer_vi_ausf_e_turret"], AITurret);
    z.name = "Panzer VI Ausf. E Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tzf_5f", false);
    z.is_turret = true;
    z.collision_radius = 28;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 1;
    py_set(z.ai.turret_armor, "top", [40, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [26, 0, 0]);
    py_set(z.ai.turret_armor, "left", [82, 0, 0]);
    py_set(z.ai.turret_armor, "right", [82, 0, 0]);
    // 120 mm mantlet. It covers most of the turret face, and this one value is that face.
    py_set(z.ai.turret_armor, "front", [120, 0, 0]);
    py_set(z.ai.turret_armor, "rear", [82, 0, 0]);
    z.ai.position_offset = [(-(14)), 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 6; // hydraulic traverse, full turn about 60 s
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "8.8cm_kwk36_l56", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(130.0)), 1.0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.coaxial_weapon = world_builder.spawn_object(world, world_coords, "mg34", false);
    z.ai.coaxial_weapon.ai.equipper = z;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 22;
    z.ai.coaxial_weapon_reload_speed = 10;
    z.no_save = true;
    return z;
});
