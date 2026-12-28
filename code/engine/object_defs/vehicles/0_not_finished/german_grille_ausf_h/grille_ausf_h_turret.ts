/**
 *
 * grille_ausf_h_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 15 cm sIG 33/1 mount in the Grille Ausf. H fighting compartment.
 * The barrel sprite points up. Pivot is the trunnion, at the center
 * of grille_ausf_h_gun.png.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("grille_ausf_h_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["grille_ausf_h_gun"], AITurret);
    z.name = "Grille Ausf. H Main Gun";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_rbl_f16", false);
    z.is_turret = true;
    z.collision_radius = 12;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 2;
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.turret_armor, "left", [15, 10, 0]);
    py_set(z.ai.turret_armor, "right", [15, 10, 0]);
    // casemate face 25 mm at 12 degrees. the mantlet is 15 mm.
    py_set(z.ai.turret_armor, "front", [25, 12, 15]);
    py_set(z.ai.turret_armor, "rear", [15, 10, 0]);
    // fighting compartment sits toward the front of the rear-engine hull
    z.ai.position_offset = [(-(18)), 0];
    z.image_rotation_offset = [0, 26];
    z.ai.rotation_range = [(-(5)), 5];
    z.ai.rotation_speed = 7; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "150mm_sig33", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(64)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 22;
    z.no_save = true;
    return z;
});
