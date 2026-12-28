/**
 *
 * sturmtiger_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 38 cm StuM RW 61 mount in the Sturmtiger casemate. The barrel sprite
 * points up. Pivot is the trunnion, at the center of sturmtiger_gun.png.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("sturmtiger_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["sturmtiger_gun"], AITurret);
    z.name = "Sturmtiger Main Gun";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_sfl_zf_1a", false);
    z.is_turret = true;
    z.collision_radius = 16;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 3;
    py_set(z.ai.turret_armor, "top", [40, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [25, 0, 0]);
    py_set(z.ai.turret_armor, "left", [82, 20, 0]);
    py_set(z.ai.turret_armor, "right", [82, 20, 0]);
    // casemate face 150 mm at 47 degrees. the mantlet casting is 150 mm.
    py_set(z.ai.turret_armor, "front", [150, 0, 0]);
    py_set(z.ai.turret_armor, "rear", [82, 5, 0]);
    z.ai.position_offset = [(-(36)), 0];
    z.image_rotation_offset = [0, 28];
    z.ai.rotation_range = [(-(10)), 10];
    z.ai.rotation_speed = 5; // handwheel, heavy rocket mortar
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "380mm_rw61", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(70)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    // historical reload is 2-3 min. practical in-game is about 90 s.
    z.ai.primary_weapon_reload_speed = 90;
    z.no_save = true;
    return z;
});
