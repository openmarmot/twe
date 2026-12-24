/**
 * 
 * stug_iii_ausf_g_main_gun object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("stug_iii_ausf_g_main_gun")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["stug_iii_gun", "stug_iii_gun"], AITurret);
    z.name = "StuG III Ausf. G Main Gun";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_sfl_zf_1a", false);
    z.is_turret = true;
    z.collision_radius = 8;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 1;
    // late Topfblende (Saukopf): 80 mm cast, face nearly vertical.
    // a stored slope would thicken a center hit. off-square shots already
    // pick up horizontal obliquity. top and bottom are the 30 mm lid.
    py_set(z.ai.turret_armor, "top", [30, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [30, 0, 0]);
    py_set(z.ai.turret_armor, "left", [80, 0, 0]);
    py_set(z.ai.turret_armor, "right", [80, 0, 0]);
    py_set(z.ai.turret_armor, "front", [80, 0, 0]);
    py_set(z.ai.turret_armor, "rear", [80, 0, 0]);
    // gun port is front-right of the casemate. pivot is the mantlet face
    // so the recoil housing sits in the port and the barrel extends forward
    z.ai.position_offset = [(-(22)), 2.4];
    z.image_rotation_offset = [0, 38];
    z.ai.rotation_range = [(-(10)), 10];
    z.ai.rotation_speed = 5; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "75mm_kwk40_l48", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(66)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.coaxial_weapon = world_builder.spawn_object(world, world_coords, "mg34", false);
    z.ai.coaxial_weapon.ai.equipper = z;
    z.ai.coaxial_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 20;
    z.ai.coaxial_weapon_reload_speed = 10;
    z.no_save = true;
    return z;
});
