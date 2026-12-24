/**
 * 
 * remote_mg42_turret object definition
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * Rundumsfeuer for the Jagdpanzer IV. Same mount art as the MG 34 remote.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("remote_mg42_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["remote_mg34_turret", "remote_mg34_turret"], AITurret);
    z.name = "Remote MG42 Turret";
    z.is_turret = true;
    z.collision_radius = 5;
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 12;
    z.ai.remote_operated = true;
    z.ai.small = true;
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.turret_armor, "left", [15, 60, 0]);
    py_set(z.ai.turret_armor, "right", [15, 60, 0]);
    py_set(z.ai.turret_armor, "front", [15, 60, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    // set position_offset on the vehicle. this mount is not shared yet.
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 10; // periscope crank
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "mg42", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon_reload_speed = 10;
    z.no_save = true;
    return z;
});
