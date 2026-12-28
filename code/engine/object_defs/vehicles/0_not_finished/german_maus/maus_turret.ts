import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("maus_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["maus_turret"], AITurret);
    z.name = "Maus Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tzf_5f", false);
    z.is_turret = true;
    z.collision_radius = 36;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 1;
    py_set(z.ai.turret_armor, "top", [60, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [60, 0, 0]);
    py_set(z.ai.turret_armor, "left", [200, 30, 0]);
    py_set(z.ai.turret_armor, "right", [200, 30, 0]);
    // 220 mm turret face plus 250 mm cast mantlet
    py_set(z.ai.turret_armor, "front", [220, 0, 250]);
    py_set(z.ai.turret_armor, "rear", [200, 10, 0]);
    z.ai.position_offset = [(-(8)), 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 6; // electric traverse, about 6 deg/s
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "128mm_pak44_l55", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(180.0)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    // coaxial 7.5 cm KwK 44 L/36.5, using the short 75 mm L/24 gun
    z.ai.coaxial_weapon = world_builder.spawn_object(world, world_coords, "75mm_kwk37_l24", false);
    z.ai.coaxial_weapon.ai.equipper = z;
    z.ai.coaxial_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 18;
    z.ai.coaxial_weapon_reload_speed = 10;
    z.no_save = true;
    return z;
});
