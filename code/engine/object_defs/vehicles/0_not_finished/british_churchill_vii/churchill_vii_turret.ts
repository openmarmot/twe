/**
 *
 * churchill_vii_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * Cast Churchill VII turret with the OQF 75 mm Mk V. The barrel sprite
 * points up. Pivot is the turret ring, at the center of
 * churchill_vii_turret.png.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("churchill_vii_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["churchill_vii_turret"], AITurret);
    z.name = "Churchill VII Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tzf_5f", false);
    z.is_turret = true;
    z.collision_radius = 28;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 1;
    py_set(z.ai.turret_armor, "top", [20, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [20, 0, 0]);
    py_set(z.ai.turret_armor, "left", [95, 0, 0]);
    py_set(z.ai.turret_armor, "right", [95, 0, 0]);
    // 152 mm turret face plus the 152 mm mantlet
    py_set(z.ai.turret_armor, "front", [152, 0, 0]);
    py_set(z.ai.turret_armor, "rear", [95, 0, 0]);
    z.ai.position_offset = [(-(8)), 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 24;
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "75mm_oqf_mkv", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(100.0)), 1.0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.coaxial_weapon = world_builder.spawn_object(world, world_coords, "besa_792mm", false);
    z.ai.coaxial_weapon.ai.equipper = z;
    z.ai.coaxial_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 6;
    z.ai.coaxial_weapon_reload_speed = 10;
    z.no_save = true;
    return z;
});
