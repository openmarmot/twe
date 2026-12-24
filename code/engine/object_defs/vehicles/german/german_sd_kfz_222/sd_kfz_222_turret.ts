/**
 * 
 * sd_kfz_222_turret object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("sd_kfz_222_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // Sockellafette: open ten-sided turret, about 8 mm, full traverse, coax MG 34.
    // The ten-sided turret is not drawn yet, so the picture is the 234/1 2 cm turret.
    // The wire grenade screen is not a roof. The vehicle sets open_top.
    z = new WorldObject(world, ["sd_kfz_234_1_turret", "sd_kfz_234_1_turret"], AITurret);
    z.name = "Sd.Kfz.222 Turret";
    z.is_turret = true;
    z.collision_radius = 19;
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tzf_6", false);
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 2;
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.turret_armor, "left", [8, 35, 0]);
    py_set(z.ai.turret_armor, "right", [8, 35, 0]);
    py_set(z.ai.turret_armor, "front", [8, 35, 0]);
    py_set(z.ai.turret_armor, "rear", [8, 35, 0]);
    z.ai.position_offset = [0, 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 15; // light 2 cm hand turret
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "2cm_kwk38_l55", false);
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(70)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon_reload_speed = 10;
    z.ai.primary_turret = true;
    z.ai.coaxial_weapon = world_builder.spawn_object(world, world_coords, "mg34", false);
    z.ai.coaxial_weapon.ai.equipper = z;
    z.ai.coaxial_weapon.ai.spawn_case = false;
    z.ai.coaxial_weapon_reload_speed = 10;
    z.no_save = true;
    return z;
});
