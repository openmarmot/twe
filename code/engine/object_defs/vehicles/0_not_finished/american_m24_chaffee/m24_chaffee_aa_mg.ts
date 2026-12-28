import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("m24_chaffee_aa_mg")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["remote_mg34_turret", "remote_mg34_turret"], AITurret);
    z.name = "M24 Chaffee AA MG";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.is_turret = true;
    z.collision_radius = 5;
    z.ai.small = true;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 10;
    py_set(z.ai.turret_armor, "top", [12.7, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [12.7, 0, 0]);
    py_set(z.ai.turret_armor, "left", [25.4, 22, 0]);
    py_set(z.ai.turret_armor, "right", [25.4, 22, 0]);
    py_set(z.ai.turret_armor, "front", [38.1, 0, 0]);
    py_set(z.ai.turret_armor, "rear", [25.4, 0, 0]);
    z.ai.position_offset = [(-(4)), 10];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 40; // pintle, hand
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "m2_browning", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_weapon_reload_speed = 12;
    z.no_save = true;
    return z;
});
