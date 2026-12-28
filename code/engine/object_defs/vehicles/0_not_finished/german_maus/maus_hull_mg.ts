import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("maus_hull_mg")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // coaxial MG 34 is a second turret so the radio operator can fire it.
    // the main turret already carries the 7.5 cm as its coaxial gun.
    z = new WorldObject(world, ["panzer_iv_hull_mg", "panzer_iv_hull_mg"], AITurret);
    z.name = "Maus MG 34";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_kfz_2", false);
    z.is_turret = true;
    z.collision_radius = 5;
    z.ai.small = true;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 10;
    py_set(z.ai.turret_armor, "top", [60, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [60, 0, 0]);
    py_set(z.ai.turret_armor, "left", [200, 30, 0]);
    py_set(z.ai.turret_armor, "right", [200, 30, 0]);
    py_set(z.ai.turret_armor, "front", [220, 0, 250]);
    py_set(z.ai.turret_armor, "rear", [200, 10, 0]);
    z.ai.position_offset = [(-(8)), 10];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 6;
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "mg34", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_weapon_reload_speed = 10;
    z.no_save = true;
    return z;
});
