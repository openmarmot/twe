/**
 *
 * m3_75mm_gmc_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 75 mm M1897A4 mount over the M3 half-track cab. The barrel sprite
 * points up. Pivot is the trunnion, at the center of m3_75mm_gmc_gun.png.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("m3_75mm_gmc_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["m3_75mm_gmc_gun"], AITurret);
    z.name = "M3 75mm GMC Gun";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tzf_5f", false);
    z.is_turret = true;
    z.collision_radius = 10;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 1;
    // gun shield front 15.9 mm at 12 degrees, sides 6.4 mm. top is open.
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [6.4, 90, 0]);
    py_set(z.ai.turret_armor, "left", [6.4, 0, 0]);
    py_set(z.ai.turret_armor, "right", [6.4, 0, 0]);
    py_set(z.ai.turret_armor, "front", [15.9, 12, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    // gun sits over the cab, toward the front of the half-track
    z.ai.position_offset = [(-(18)), 0];
    // 19 degrees left, 21 degrees right
    z.ai.rotation_range = [(-(19)), 21];
    z.ai.rotation_speed = 8; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "75mm_m1897a4", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    // drawn muzzle is about 70 px forward of the trunnion
    z.ai.primary_weapon.ai.smoke_offset = [(-(70.0)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 8;
    z.no_save = true;
    return z;
});
