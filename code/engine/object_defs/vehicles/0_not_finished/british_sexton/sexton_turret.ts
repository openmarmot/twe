/**
 *
 * sexton_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 25-pdr mount in the Sexton fighting compartment.
 * Traverse is 25 degrees left and 15 degrees right.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("sexton_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["sexton_gun"], AITurret);
    z.name = "Sexton 25-pdr";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_sfl_zf_1a", false);
    z.is_turret = true;
    z.collision_radius = 12;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 2;
    // gun shield. top stays open with the fighting compartment.
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [19, 0, 0]);
    py_set(z.ai.turret_armor, "left", [13, 0, 0]);
    py_set(z.ai.turret_armor, "right", [13, 0, 0]);
    py_set(z.ai.turret_armor, "front", [25, 30, 0]);
    py_set(z.ai.turret_armor, "rear", [13, 0, 0]);
    // gun sits left of center, toward the front of the open compartment.
    z.ai.position_offset = [(-(18)), (-(8))];
    z.ai.rotation_range = [(-(25)), 15];
    z.ai.rotation_speed = 6; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "88mm_25pdr", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(90.0)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 9;
    z.no_save = true;
    return z;
});
