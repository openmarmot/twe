/**
 * 
 * 234_2_turret object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("234_2_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["sd_kfz_234_2_turret", "sd_kfz_234_2_turret"], AITurret);
    z.name = "Sd.Kfz.234/2 Turret";
    z.is_turret = true;
    z.collision_radius = 22;
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tzf_6", false);
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 1;
    py_set(z.ai.turret_armor, "top", [8, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [13, 0, 0]);
    py_set(z.ai.turret_armor, "left", [14.5, 24, 0]);
    py_set(z.ai.turret_armor, "right", [14.5, 24, 0]);
    py_set(z.ai.turret_armor, "front", [30, 20, 0]);
    py_set(z.ai.turret_armor, "rear", [14.5, 24, 0]);
    z.ai.position_offset = [(-(16)), 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 6; // manual traverse, full turn about 60 s
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "5cm_kwk39_l60", false);
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(70)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon_reload_speed = 15;
    z.ai.primary_turret = true;
    z.ai.coaxial_weapon = world_builder.spawn_object(world, world_coords, "mg42", false);
    z.ai.coaxial_weapon.ai.equipper = z;
    z.ai.coaxial_weapon.ai.spawn_case = false;
    z.ai.coaxial_weapon_reload_speed = 10;
    z.no_save = true;
    return z;
});
