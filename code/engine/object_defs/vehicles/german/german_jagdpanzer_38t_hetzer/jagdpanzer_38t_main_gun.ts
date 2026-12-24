/**
 * 
 * jagdpanzer_38t_main_gun object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("jagdpanzer_38t_main_gun")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["jagdpanzer_38t_main_gun", "jagdpanzer_38t_main_gun"], AITurret);
    z.name = "Jagdpanzer 38t Main Gun";
    z.is_turret = true;
    z.collision_radius = 16;
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_sfl_zf_1", false);
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 1;
    // 60 mm cast mantlet. 40 degrees puts a square hit near the lower nose
    // (~78 mm line of sight). the 60 degree glacis angle made this face as
    // hard as the upper plate. off-square shots still pick up horizontal angle.
    py_set(z.ai.turret_armor, "top", [60, 40, 0]);
    py_set(z.ai.turret_armor, "bottom", [60, 40, 0]);
    py_set(z.ai.turret_armor, "left", [60, 40, 0]);
    py_set(z.ai.turret_armor, "right", [60, 40, 0]);
    py_set(z.ai.turret_armor, "front", [60, 40, 0]);
    py_set(z.ai.turret_armor, "rear", [60, 40, 0]);
    z.ai.position_offset = [(-(45)), 10];
    // positive rotation is left. 5 degrees left, 11 degrees right.
    z.ai.rotation_range = [(-(11)), 5];
    z.ai.rotation_speed = 4; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "7.5cm_pak39_L48", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(83)), (-(1))];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 20;
    z.no_save = true;
    return z;
});
