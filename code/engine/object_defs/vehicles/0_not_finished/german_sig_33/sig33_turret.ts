/**
 *
 * sig33_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 15 cm sIG 33 shield and short barrel. Traverse is 12 degrees
 * total. The barrel sprite points up. Reuses 150mm_sig33.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("sig33_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["sig33_turret"], AITurret);
    z.name = "sIG 33";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_rbl_f16", false);
    z.is_turret = true;
    z.collision_radius = 18;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 2;
    // 5 mm shield at 18 degrees from vertical. rear is open.
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.turret_armor, "left", [5, 8, 0]);
    py_set(z.ai.turret_armor, "right", [5, 8, 0]);
    py_set(z.ai.turret_armor, "front", [5, 18, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    z.ai.position_offset = [(-(14)), 0];
    z.image_rotation_offset = [0, 8];
    // published traverse is 11.5 degrees total
    z.ai.rotation_range = [(-(6)), 6];
    z.ai.rotation_speed = 5; // traversing screw
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "150mm_sig33", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(22)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    // towed crew, about 24 s. the Grille casemate waits 22 s.
    z.ai.primary_weapon_reload_speed = 24;
    z.no_save = true;
    return z;
});
