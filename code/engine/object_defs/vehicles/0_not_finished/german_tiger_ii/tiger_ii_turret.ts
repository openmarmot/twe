import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("tiger_ii_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["tiger_ii_turret"], AITurret);
    z.name = "Tiger II Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tzf_5f", false);
    z.is_turret = true;
    z.collision_radius = 34;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 1;
    py_set(z.ai.turret_armor, "top", [40, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [40, 0, 0]);
    py_set(z.ai.turret_armor, "left", [80, 21, 0]);
    py_set(z.ai.turret_armor, "right", [80, 21, 0]);
    py_set(z.ai.turret_armor, "front", [180, 10, 0]);
    py_set(z.ai.turret_armor, "rear", [80, 20, 0]);
    z.ai.position_offset = [(-(16)), 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 16; // hydraulic traverse, ~19 deg/s peak
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "8.8cm_pak43_l71", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(160.0)), 1.0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.coaxial_weapon = world_builder.spawn_object(world, world_coords, "mg34", false);
    z.ai.coaxial_weapon.ai.equipper = z;
    z.ai.coaxial_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 20;
    z.ai.coaxial_weapon_reload_speed = 10;
    z.no_save = true;
    return z;
});
