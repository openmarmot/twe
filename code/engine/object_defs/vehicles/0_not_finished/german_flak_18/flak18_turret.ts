/**
 *
 * flak18_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 8.8 cm Flak 18 / 36 pedestal on the cruciform. Full 360 degree
 * traverse. The barrel sprite points up.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("flak18_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["flak18_turret"], AITurret);
    z.name = "Flak 18";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_zf_38", false);
    z.is_turret = true;
    z.collision_radius = 20;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 1;
    // 10 mm shield at 18 degrees from vertical. rear is open.
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.turret_armor, "left", [10, 8, 0]);
    py_set(z.ai.turret_armor, "right", [10, 8, 0]);
    py_set(z.ai.turret_armor, "front", [10, 18, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    z.ai.position_offset = [0, 0];
    z.image_rotation_offset = [0, 20];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 16; // AA handwheels
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "8.8cm_flak18", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(65)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    // about 4 s between rounds
    z.ai.primary_weapon_reload_speed = 4;
    z.no_save = true;
    return z;
});
