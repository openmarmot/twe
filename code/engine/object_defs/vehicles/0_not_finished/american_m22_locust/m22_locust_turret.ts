import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("m22_locust_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["m22_locust_turret"], AITurret);
    z.name = "M22 Locust Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tzf_5f", false);
    z.is_turret = true;
    z.collision_radius = 18;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 1;
    // enclosed turret. mantlet 25.4 mm, sides 25.4 mm at 5 degrees.
    py_set(z.ai.turret_armor, "top", [12.7, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [12.7, 0, 0]);
    py_set(z.ai.turret_armor, "left", [25.4, 5, 0]);
    py_set(z.ai.turret_armor, "right", [25.4, 5, 0]);
    py_set(z.ai.turret_armor, "front", [25.4, 0, 0]);
    py_set(z.ai.turret_armor, "rear", [25.4, 0, 0]);
    z.ai.position_offset = [(-(4)), 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 15; // manual traverse, about 15 deg/s
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "37mm_m6", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(80.0)), 1.0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.coaxial_weapon = world_builder.spawn_object(world, world_coords, "m1919a4", false);
    z.ai.coaxial_weapon.ai.equipper = z;
    z.ai.coaxial_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 12;
    z.ai.coaxial_weapon_reload_speed = 10;
    z.no_save = true;
    return z;
});
