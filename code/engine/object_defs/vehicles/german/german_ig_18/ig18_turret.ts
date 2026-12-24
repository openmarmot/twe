/**
 * 
 * ig18_turret object definition
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * notes :
 * The leIG 18 does not pivot the trail for its traverse. A screw slides
 * the top carriage along the axle, and the rear of that carriage is
 * hinged to the box trail, so the barrel yaws. Published traverse is
 * 12 degrees total. The sprite pivot is that hinge.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("ig18_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["ig18_turret"], AITurret);
    z.name = "leIG 18";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_rbl_f16", false);
    z.is_turret = true;
    z.collision_radius = 16;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 2;
    // fixed shield: front plate with a mild rake, and side cheeks
    // that turn back toward the wheels. the upper flap is steeper
    // when it is raised, and it folds, so it is not its own face.
    // thickness is an estimate. rear is open.
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.turret_armor, "left", [4, 10, 0]);
    py_set(z.ai.turret_armor, "right", [4, 10, 0]);
    py_set(z.ai.turret_armor, "front", [4, 15, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    // hinge sits on the front of the trail, 10 px forward of the
    // chassis center. barrel art points up. nudge in image_tool.
    z.ai.position_offset = [(-(19)), 0];
    // pivot is the rear of the cradle, 10 px below the turret image center
    z.image_rotation_offset = [0, 10];
    z.ai.rotation_range = [(-(6)), 6];
    z.ai.rotation_speed = 5; // traversing screw
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "75mm_leig18", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    // muzzle is about 21 px forward of the hinge
    z.ai.primary_weapon.ai.smoke_offset = [(-(21)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    // about 7.5 rpm. the piece could do 8-12. the Pak 40 waits 20 s.
    z.ai.primary_weapon_reload_speed = 8;
    z.no_save = true;
    return z;
});
