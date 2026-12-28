import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("pe2_ventral_gun")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // Ventral UBT. heading_offset 180 faces the gun aft.
    z = new WorldObject(world, ["pe2_ventral_gun"], AITurret);
    z.name = "Pe-2 Ventral UBT";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.is_turret = true;
    z.collision_radius = 6;
    z.ai.small = true;
    z.ai.vehicle_mount_side = "rear";
    z.ai.turret_accuracy = 6;
    py_set(z.ai.turret_armor, "top", [9, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [9, 0, 0]);
    py_set(z.ai.turret_armor, "left", [9, 0, 0]);
    py_set(z.ai.turret_armor, "right", [9, 0, 0]);
    py_set(z.ai.turret_armor, "front", [9, 0, 0]);
    py_set(z.ai.turret_armor, "rear", [13, 0, 0]);
    z.ai.position_offset = [36, 0];
    z.ai.heading_offset = 180;
    z.ai.rotation_range = [(-(50)), 50];
    z.ai.rotation_speed = 40;
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "127mm_berezin_ub", false);
    z.ai.primary_weapon.ai.magazine = world_builder.spawn_object(
        world, world_coords, "127mm_berezin_ubt_belt", false
    );
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_weapon_reload_speed = 16;
    z.no_save = true;
    return z;
});
