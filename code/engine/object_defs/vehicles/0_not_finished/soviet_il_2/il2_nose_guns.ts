import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("il2_nose_guns")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // Fixed wing battery: twin VYa-23 with coaxial twin ShKAS.
    z = new WorldObject(world, ["il2_nose_guns"], AITurret);
    z.name = "Il-2 Wing Guns";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.is_turret = true;
    z.collision_radius = 8;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 4;
    py_set(z.ai.turret_armor, "top", [6, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [6, 0, 0]);
    py_set(z.ai.turret_armor, "left", [6, 0, 0]);
    py_set(z.ai.turret_armor, "right", [6, 0, 0]);
    py_set(z.ai.turret_armor, "front", [6, 0, 64]);
    py_set(z.ai.turret_armor, "rear", [12, 0, 0]);
    z.ai.position_offset = [(-(80)), 0];
    z.ai.rotation_range = [(-(4)), 4];
    z.ai.rotation_speed = 8;
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "23mm_vya23_twin", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.coaxial_weapon = world_builder.spawn_object(world, world_coords, "762mm_shkas_twin", false);
    z.ai.coaxial_weapon.ai.equipper = z;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 18;
    z.ai.coaxial_weapon_reload_speed = 16;
    z.no_save = true;
    return z;
});
