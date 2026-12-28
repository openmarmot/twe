import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("flakpanzer_38t_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // Rear open fighting compartment, 10 mm at 25 degrees, 2 cm Flak 38.
    z = new WorldObject(world, ["flakpanzer_38t_turret"], AITurret);
    z.name = "Flakpanzer 38(t) Flak 38";
    z.is_turret = true;
    z.collision_radius = 22;
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 3;
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.turret_armor, "left", [10, 25, 0]);
    py_set(z.ai.turret_armor, "right", [10, 25, 0]);
    py_set(z.ai.turret_armor, "front", [10, 25, 0]);
    py_set(z.ai.turret_armor, "rear", [10, 25, 0]);
    // fighting compartment sits toward the rear of the hull
    z.ai.position_offset = [28, 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 30; // hand traverse, about 30 deg/s
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "2cm_flak38", false);
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(70)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon_reload_speed = 8;
    z.ai.primary_turret = true;
    z.no_save = true;
    return z;
});
