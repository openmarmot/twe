/**
 *
 * achilles_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Open 17-pdr turret on the Achilles. The barrel sprite points up.
 * Pivot is the turret ring, at the center of achilles_turret.png.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("achilles_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["achilles_turret"], AITurret);
    z.name = "Achilles Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tzf_5f", false);
    z.is_turret = true;
    z.collision_radius = 30;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 1;
    // open-top turret. shield 57 mm at 45 degrees, sides 25.4 mm at 15.
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [12.7, 0, 0]);
    py_set(z.ai.turret_armor, "left", [25.4, 15, 0]);
    py_set(z.ai.turret_armor, "right", [25.4, 15, 0]);
    py_set(z.ai.turret_armor, "front", [57, 45, 0]);
    py_set(z.ai.turret_armor, "rear", [25.4, 0, 0]);
    z.ai.position_offset = [16, 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 7; // hand traverse
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "76mm_17pdr", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(140.0)), 1.0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 8;
    z.no_save = true;
    return z;
});
