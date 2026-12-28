import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("marder_iii_m_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["marder_iii_m_gun"], AITurret);
    z.name = "Marder III Ausf. M Main Gun";
    z.is_turret = true;
    z.collision_radius = 16;
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_sfl_zf_1a", false);
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 1;
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.turret_armor, "left", [10, 15, 0]);
    py_set(z.ai.turret_armor, "right", [10, 15, 0]);
    py_set(z.ai.turret_armor, "front", [15, 25, 0]);
    py_set(z.ai.turret_armor, "rear", [10, 10, 0]);
    z.ai.position_offset = [(-(8)), 0];
    z.image_rotation_offset = [0, 28];
    z.ai.rotation_range = [(-(21)), 21];
    z.ai.rotation_speed = 12; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "75mm_pak40", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(76)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 20;
    z.no_save = true;
    return z;
});
