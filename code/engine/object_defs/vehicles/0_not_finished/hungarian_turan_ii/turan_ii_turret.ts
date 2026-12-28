import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("turan_ii_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["turan_ii_turret"], AITurret);
    z.name = "Turán II Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tzf_5f", false);
    z.is_turret = true;
    z.collision_radius = 26;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 2;
    py_set(z.ai.turret_armor, "top", [13, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [13, 0, 0]);
    py_set(z.ai.turret_armor, "left", [25, 15, 0]);
    py_set(z.ai.turret_armor, "right", [25, 15, 0]);
    py_set(z.ai.turret_armor, "front", [50, 10, 60]); // 50 mm plate plus 60 mm mantlet
    py_set(z.ai.turret_armor, "rear", [25, 15, 0]);
    z.ai.position_offset = [(-(8)), 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 13; // hand traverse, about 13 deg/s
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "75mm_41m", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(90.0)), 1.0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.coaxial_weapon = world_builder.spawn_object(world, world_coords, "gebauer_34_40am", false);
    z.ai.coaxial_weapon.ai.equipper = z;
    z.ai.coaxial_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 6;
    z.ai.coaxial_weapon_reload_speed = 10;
    z.no_save = true;
    return z;
});
