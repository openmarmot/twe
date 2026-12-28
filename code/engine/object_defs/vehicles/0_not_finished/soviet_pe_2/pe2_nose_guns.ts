import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("pe2_nose_guns")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // Fixed nose battery: Berezin UB with coaxial ShKAS.
    z = new WorldObject(world, ["pe2_nose_guns"], AITurret);
    z.name = "Pe-2 Nose Guns";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.is_turret = true;
    z.collision_radius = 8;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 4;
    py_set(z.ai.turret_armor, "top", [9, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [9, 0, 0]);
    py_set(z.ai.turret_armor, "left", [9, 0, 0]);
    py_set(z.ai.turret_armor, "right", [9, 0, 0]);
    py_set(z.ai.turret_armor, "front", [13, 0, 0]);
    py_set(z.ai.turret_armor, "rear", [9, 0, 0]);
    z.ai.position_offset = [(-(90)), 0];
    z.ai.rotation_range = [(-(4)), 4];
    z.ai.rotation_speed = 8;
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "127mm_berezin_ub", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.coaxial_weapon = world_builder.spawn_object(world, world_coords, "762mm_shkas", false);
    z.ai.coaxial_weapon.ai.magazine = world_builder.spawn_object(
        world, world_coords, "762mm_shkas_belt_450", false
    );
    z.ai.coaxial_weapon.ai.equipper = z;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 16;
    z.ai.coaxial_weapon_reload_speed = 16;
    z.no_save = true;
    return z;
});
