import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("panzer_iv_70_a_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["panzer_iv_70_a_gun"], AITurret);
    z.name = "Panzer IV/70(A) Main Gun";
    z.is_turret = true;
    z.collision_radius = 12;
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_sfl_zf_1a", false);
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 1;
    py_set(z.ai.turret_armor, "top", [20, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [10, 0, 0]);
    py_set(z.ai.turret_armor, "left", [40, 25, 0]);
    py_set(z.ai.turret_armor, "right", [40, 25, 0]);
    py_set(z.ai.turret_armor, "front", [80, 50, 0]);
    py_set(z.ai.turret_armor, "rear", [20, 35, 0]);
    z.ai.position_offset = [(-(36)), 4];
    z.image_rotation_offset = [0, 34];
    z.ai.rotation_range = [(-(10)), 10];
    z.ai.rotation_speed = 7; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "75mm_kwk42_l70", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(140.0)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 15;
    z.no_save = true;
    return z;
});
