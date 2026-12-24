/**
 * 
 * german_8cm_mortar_turret object definition
 * 
 * repo : https://github.com/openmarmot/twe
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("german_8cm_mortar_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    // field mortar tube. the Sd.Kfz.251/2 keeps 251_2_turret (hull offset).
    // tube sprite is still 251_2_turret until this mount has its own art.
    z = new WorldObject(world, ["251_2_turret"], AITurret);
    z.name = "8cm Granatwerfer 34 Turret";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.is_turret = true;
    z.collision_radius = 5;
    // center means the tube is not a separate hit volume. the mortar
    // is the vehicle; crew hits go through the open passenger compartment.
    z.ai.vehicle_mount_side = "center";
    z.ai.turret_accuracy = 1;
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.turret_armor, "left", [0, 0, 0]);
    py_set(z.ai.turret_armor, "right", [0, 0, 0]);
    py_set(z.ai.turret_armor, "front", [0, 0, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    z.ai.position_offset = [0, 0];
    z.ai.rotation_range = [(-(30)), 30];
    z.ai.rotation_speed = 10; // bipod lay
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "8cmGrW34", false);
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    z.ai.primary_weapon.ai.smoke_offset = [(-(0)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon_reload_speed = 3;
    z.ai.primary_turret = true;
    z.no_save = true;
    return z;
});
