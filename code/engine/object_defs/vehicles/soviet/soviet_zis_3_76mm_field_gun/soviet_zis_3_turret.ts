/**
 * 
 * soviet_zis_3_turret object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_zis_3_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // ref : https://tanks-encyclopedia.com/ww2/nazi_germany/sdkfz-251_hanomag.php
    z = new WorldObject(world, ["zis_3_turret"], AITurret);
    z.name = "ZiS 3 76 turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_zf_38", false);
    z.is_turret = true;
    z.collision_radius = 18;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 1;
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.turret_armor, "left", [6, 22, 0]);
    py_set(z.ai.turret_armor, "right", [6, 22, 0]);
    py_set(z.ai.turret_armor, "front", [6, 36, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    z.ai.position_offset = [0, 0];
    // carriage traverse is about 54 degrees total
    z.ai.rotation_range = [(-(27)), 27];
    z.ai.rotation_speed = 8; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "76mm_m1940_f34", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(76)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    // adapt to add indirect fire
    z.ai.primary_weapon.ai.indirect_range = 13000;
    z.ai.primary_weapon.ai.indirect_fire = true;
    z.ai.primary_weapon.ai.indirect_fire_mode = true;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 20;
    z.no_save = true;
    return z;
});
