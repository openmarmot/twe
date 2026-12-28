import { py_iter, py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("kugelblitz_turret")(function create(world: any, world_coords: any): any {
    let z: any;
    let barrel: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // Fully enclosed spherical turret, twin 3 cm MK 103/38.
    z = new WorldObject(world, ["kugelblitz_turret"], AITurret);
    z.name = "Kugelblitz Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.is_turret = true;
    z.collision_radius = 26;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 2;
    py_set(z.ai.turret_armor, "top", [18, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [15, 0, 0]);
    py_set(z.ai.turret_armor, "left", [25, 20, 0]);
    py_set(z.ai.turret_armor, "right", [25, 20, 0]);
    py_set(z.ai.turret_armor, "front", [25, 30, 20]); // rounded plate plus 20 mm mantlet
    py_set(z.ai.turret_armor, "rear", [25, 20, 0]);
    z.ai.position_offset = [(-(8)), 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 23; // hydraulic traverse, about 23 deg/s
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "30mm_mk103_twin", false);
    z.ai.primary_weapon.ai.equipper = z;
    for (barrel of py_iter(z.ai.primary_weapon.ai.barrels)) {
        barrel.ai.equipper = z;
    }
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 25;
    z.no_save = true;
    return z;
});
