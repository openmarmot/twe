import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("flakzwilling_43_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // Twin 3.7 cm Flak 43, 10 mm shield at 15 degrees, 360 degree traverse.
    z = new WorldObject(world, ["flakzwilling_43_turret"], AITurret);
    z.name = "3.7 cm Flakzwilling 43";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.is_turret = true;
    z.collision_radius = 22;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 2;
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.turret_armor, "left", [10, 15, 0]);
    py_set(z.ai.turret_armor, "right", [10, 15, 0]);
    py_set(z.ai.turret_armor, "front", [10, 15, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    z.ai.position_offset = [0, 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 20; // AA mount, hand
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "37mm_flakzwilling43", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 4;
    z.no_save = true;
    return z;
});
