import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("soviet_ml_20_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["soviet_ml_20_turret"], AITurret);
    z.name = "152 mm ML-20";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_zf_38", false);
    z.is_turret = true;
    z.collision_radius = 20;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 2;
    // gun shield 7 mm at 12 degrees. rear is open.
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.turret_armor, "left", [7, 12, 0]);
    py_set(z.ai.turret_armor, "right", [7, 12, 0]);
    py_set(z.ai.turret_armor, "front", [7, 12, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    z.ai.position_offset = [0, 0];
    z.ai.rotation_range = [(-(29)), 29];
    z.ai.rotation_speed = 5; // handwheel, heavy gun
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "152mm_ml20", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(90)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 17;
    z.no_save = true;
    return z;
});
