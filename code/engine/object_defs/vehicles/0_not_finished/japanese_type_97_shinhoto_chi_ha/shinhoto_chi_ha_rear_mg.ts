import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("shinhoto_chi_ha_rear_mg")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // turret-rear Type 97 ball mount. no coaxial MG on the Shinhoto Chi-Ha.
    z = new WorldObject(world, ["panzer_iv_hull_mg", "panzer_iv_hull_mg"], AITurret);
    z.name = "Type 97 Shinhoto Chi-Ha Turret Rear MG";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.is_turret = true;
    z.collision_radius = 5;
    z.ai.small = true;
    z.ai.vehicle_mount_side = "rear";
    z.ai.turret_accuracy = 10;
    py_set(z.ai.turret_armor, "top", [15, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [15, 0, 0]);
    py_set(z.ai.turret_armor, "left", [26, 11, 0]);
    py_set(z.ai.turret_armor, "right", [26, 11, 0]);
    py_set(z.ai.turret_armor, "front", [33, 10, 0]);
    py_set(z.ai.turret_armor, "rear", [26, 11, 0]);
    z.ai.position_offset = [14, 0];
    // ball mount faces 180 degrees aft, with 30 degrees of traverse either way
    z.ai.heading_offset = 180;
    z.ai.rotation_range = [(-(30)), 30];
    z.ai.rotation_speed = 40; // ball mount, hand
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "type97_77mm_mg", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_weapon_reload_speed = 8;
    z.no_save = true;
    return z;
});
