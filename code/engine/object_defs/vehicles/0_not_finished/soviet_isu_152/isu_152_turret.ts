/**
 *
 * isu_152_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * ML-20S mount in the ISU-152 casemate. The barrel sprite points up.
 * Pivot is the trunnion, at the center of isu_152_gun.png.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("isu_152_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["isu_152_gun"], AITurret);
    z.name = "ISU-152 Gun";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tsh_17", false);
    z.is_turret = true;
    z.collision_radius = 14;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 2;
    py_set(z.ai.turret_armor, "top", [30, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [20, 0, 0]);
    py_set(z.ai.turret_armor, "left", [75, 20, 0]);
    py_set(z.ai.turret_armor, "right", [75, 20, 0]);
    py_set(z.ai.turret_armor, "front", [90, 30, 0]);
    py_set(z.ai.turret_armor, "rear", [60, 0, 0]);
    // casemate sits toward the front of the IS hull
    z.ai.position_offset = [(-(40)), 0];
    z.ai.rotation_range = [(-(3)), 7];
    z.ai.rotation_speed = 5; // handwheel, heavy gun
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "152mm_ml20s", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(140)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    // separate-loading 152 mm. IS-2 122 mm reload is 30.
    z.ai.primary_weapon_reload_speed = 25;
    z.no_save = true;
    return z;
});
