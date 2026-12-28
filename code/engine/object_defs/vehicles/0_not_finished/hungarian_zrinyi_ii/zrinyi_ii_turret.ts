import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("zrinyi_ii_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["zrinyi_ii_gun"], AITurret);
    z.name = "Zrínyi II Main Gun";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_sfl_zf_1a", false);
    z.is_turret = true;
    z.collision_radius = 12;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 2;
    py_set(z.ai.turret_armor, "top", [13, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [13, 0, 0]);
    py_set(z.ai.turret_armor, "left", [25, 10, 0]);
    py_set(z.ai.turret_armor, "right", [25, 10, 0]);
    // casemate face 75 mm at 15 degrees. the mantlet casting is 75 mm.
    py_set(z.ai.turret_armor, "front", [75, 15, 75]);
    py_set(z.ai.turret_armor, "rear", [25, 10, 0]);
    z.ai.position_offset = [(-(40)), 4];
    z.image_rotation_offset = [0, 34];
    z.ai.rotation_range = [(-(11)), 11];
    z.ai.rotation_speed = 5; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "105mm_40_43m", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(80)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 9;
    z.no_save = true;
    return z;
});
