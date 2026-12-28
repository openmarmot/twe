/**
 *
 * ho_ni_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 75 mm Type 90 mount in the Type 1 Ho-Ni I fighting compartment.
 * The barrel sprite points up. Pivot is the trunnion, at the center
 * of ho_ni_gun.png.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("ho_ni_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["ho_ni_gun"], AITurret);
    z.name = "Type 1 Ho-Ni I Gun";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_sfl_zf_1a", false);
    z.is_turret = true;
    z.collision_radius = 12;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 2;
    // casemate. top and rear stay open with the fighting compartment.
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.turret_armor, "left", [18, 0, 0]);
    py_set(z.ai.turret_armor, "right", [18, 0, 0]);
    py_set(z.ai.turret_armor, "front", [50, 12, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    z.ai.position_offset = [(-(10)), 0];
    z.image_rotation_offset = [0, 26];
    z.ai.rotation_range = [(-(10)), 10];
    z.ai.rotation_speed = 6; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "75mm_type90", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(90.0)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 6;
    z.no_save = true;
    return z;
});
