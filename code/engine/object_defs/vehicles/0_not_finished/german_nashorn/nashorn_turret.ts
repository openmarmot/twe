/**
 *
 * nashorn_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 8.8 cm Pak 43/1 mount in the Nashorn fighting compartment.
 * The barrel sprite points up. Pivot is the trunnion, at the center
 * of nashorn_gun.png.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("nashorn_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["nashorn_gun"], AITurret);
    z.name = "Nashorn Gun";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_sfl_zf_1a", false);
    z.is_turret = true;
    z.collision_radius = 10;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 1;
    // gun shield. top stays open with the fighting compartment.
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.turret_armor, "left", [10, 15, 0]);
    py_set(z.ai.turret_armor, "right", [10, 15, 0]);
    py_set(z.ai.turret_armor, "front", [15, 30, 0]);
    py_set(z.ai.turret_armor, "rear", [10, 10, 0]);
    // fighting compartment sits toward the rear of the hull.
    // nudge in image_tool if the shield sits off the plate.
    z.ai.position_offset = [24, 0];
    z.ai.rotation_range = [(-(15)), 15];
    z.ai.rotation_speed = 7; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "8.8cm_pak43_l71", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    // drawn muzzle is about 120 px forward of the trunnion
    z.ai.primary_weapon.ai.smoke_offset = [(-(120.0)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 18;
    z.no_save = true;
    return z;
});
