/**
 * 
 * jagdpanzer_iv_main_gun object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("jagdpanzer_iv_main_gun")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // ref : https://tanks-encyclopedia.com/ww2/nazi_germany/jagdpanzer-iv.php
    z = new WorldObject(world, ["jagdpanzer_iv_turret", "jagdpanzer_iv_turret"], AITurret);
    z.name = "Jagdpanzer IV Main Gun";
    z.is_turret = true;
    z.collision_radius = 12;
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_sfl_zf_1a", false);
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 1;
    // Saukopfblende: 80 mm cast, face nearly vertical. a stored slope
    // would thicken a center hit. off-square shots already pick up
    // horizontal obliquity. top and bottom are the lid.
    py_set(z.ai.turret_armor, "top", [30, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [30, 0, 0]);
    py_set(z.ai.turret_armor, "left", [80, 0, 0]);
    py_set(z.ai.turret_armor, "right", [80, 0, 0]);
    py_set(z.ai.turret_armor, "front", [80, 0, 0]);
    py_set(z.ai.turret_armor, "rear", [80, 0, 0]);
    // mantlet center on the glacis, right of the centerline.
    // pivot is the saukopf so the barrel extends forward.
    z.ai.position_offset = [(-(39.6)), 6];
    z.image_rotation_offset = [(-(0.1)), 32.5];
    z.ai.rotation_range = [(-(10)), 10];
    z.ai.rotation_speed = 5; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "7.5cm_pak39_L48", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(71)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 20;
    z.no_save = true;
    return z;
});
