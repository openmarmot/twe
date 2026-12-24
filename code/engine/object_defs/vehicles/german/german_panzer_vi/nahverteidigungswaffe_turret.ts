/**
 * 
 * nahverteidigungswaffe_turret object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("nahverteidigungswaffe_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // this is the late war german smoke/he mortar device
    z = new WorldObject(world, ["panzer_iv_hull_mg"], AITurret);
    z.name = "Nahverteidigungswaffe Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.render = false; // this turret is small enough to be basically invisible from outside a tank. its just a circle with a hole in it.
    z.is_turret = true;
    z.collision_radius = 5;
    z.ai.small = true;
    z.ai.vehicle_mount_side = "center"; // this makes it un-hittable
    z.ai.turret_accuracy = 30;
    py_set(z.ai.turret_armor, "top", [16, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.turret_armor, "left", [5, 0, 0]);
    py_set(z.ai.turret_armor, "right", [5, 0, 0]);
    py_set(z.ai.turret_armor, "front", [5, 0, 0]);
    py_set(z.ai.turret_armor, "rear", [5, 0, 0]);
    z.ai.position_offset = [0, 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 40; // hand-turned roof launcher
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "nahverteidigungswaffe", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_weapon_reload_speed = 5;
    z.no_save = true;
    return z;
});
