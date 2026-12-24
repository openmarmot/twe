/**
 * 
 * sd_kfz_251_mg34_turret object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as random from "../../../../../ts_compat/random.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("sd_kfz_251_mg34_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // ref : https://tanks-encyclopedia.com/ww2/nazi_germany/sdkfz-251_hanomag.php
    z = new WorldObject(world, ["sd_kfz_251_mg34_turret", "sd_kfz_251_mg34_turret"], AITurret);
    z.name = "Sd.Kfz.251 MG34 Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.is_turret = true;
    z.collision_radius = 5;
    z.ai.small = true;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 10;
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [13, 0, 0]);
    py_set(z.ai.turret_armor, "left", [6, 22, 0]);
    py_set(z.ai.turret_armor, "right", [6, 22, 0]);
    py_set(z.ai.turret_armor, "front", [6, 36, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    z.ai.position_offset = [(-(10)), 0];
    z.ai.rotation_range = [(-(20)), 20];
    z.ai.rotation_speed = 50; // pintle, hand
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "mg34", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon_reload_speed = 10;
    z.ai.primary_turret = true;
    z.no_save = true;
    return z;
});
