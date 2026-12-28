/**
 *
 * archer_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Rear-facing 17-pdr mount in the Archer casemate. The barrel sprite
 * points up; heading_offset 180 turns it aft. Pivot is the trunnion,
 * at the center of archer_gun.png.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("archer_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["archer_gun"], AITurret);
    z.name = "Archer Gun";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tzf_5f", false);
    z.is_turret = true;
    z.collision_radius = 12;
    z.ai.vehicle_mount_side = "rear";
    z.ai.turret_accuracy = 1;
    // open casemate. gun-facing wall 20 mm at 23 degrees.
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.turret_armor, "left", [20, 12, 0]);
    py_set(z.ai.turret_armor, "right", [20, 12, 0]);
    py_set(z.ai.turret_armor, "front", [20, 23, 0]);
    py_set(z.ai.turret_armor, "rear", [20, 15, 0]);
    // fighting compartment sits toward the rear of the Valentine hull
    z.ai.position_offset = [28, 0];
    // gun faces 180 degrees aft, with 11 degrees of traverse either way
    z.ai.heading_offset = 180;
    z.ai.rotation_range = [(-(11)), 11];
    z.ai.rotation_speed = 5; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "76mm_17pdr", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(140.0)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 8;
    z.no_save = true;
    return z;
});
