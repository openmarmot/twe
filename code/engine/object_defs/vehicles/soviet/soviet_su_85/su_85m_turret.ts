/**
 * 
 * su_85m_turret object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("su_85m_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // SU-85M kept the D-5S and used the 75 mm SU-100 casemate collar.
    // The picture is still the SU-85 gun.
    z = new WorldObject(world, ["su_85_turret"], AITurret);
    z.name = "SU-85M Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tsh_16", false);
    z.is_turret = true;
    z.collision_radius = 12;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 2;
    py_set(z.ai.turret_armor, "top", [20, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.turret_armor, "left", [45, 21, 0]);
    py_set(z.ai.turret_armor, "right", [45, 21, 0]);
    py_set(z.ai.turret_armor, "front", [75, 10, 0]);
    py_set(z.ai.turret_armor, "rear", [45, 9, 0]);
    z.ai.position_offset = [(-(47)), 8];
    z.ai.rotation_range = [(-(10)), 10];
    z.ai.rotation_speed = 5; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "85mm_d_5s", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(147)), 0];
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 21;
    z.no_save = true;
    return z;
});
