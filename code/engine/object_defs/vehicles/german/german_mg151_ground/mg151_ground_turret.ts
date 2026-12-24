/**
 * 
 * mg151_ground_turret object definition
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * notes :
 * A single MG 151/20 on an improvised ground mount.
 * Luftwaffe airfield and object defense, later in the war.
 * The sprite is the sMG42 until a mount is drawn.
 * Armor stays at zero until that art shows a shield.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("mg151_ground_turret")(function create(world: any, world_coords: any): any {
    let z: any;
    let gun: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["smg42_gun"], AITurret);
    z.name = "MG 151/20 Ground Mount";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.is_turret = true;
    z.collision_radius = 5;
    z.ai.vehicle_mount_side = "top";
    z.ai.small = true;
    // improvised pipe or log. less steady than the Drilling's sighted pedestal
    z.ai.turret_accuracy = 6;
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.turret_armor, "left", [0, 0, 0]);
    py_set(z.ai.turret_armor, "right", [0, 0, 0]);
    py_set(z.ai.turret_armor, "front", [0, 0, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    z.ai.position_offset = [0, 0];
    // a pedestal tracks all the way around. the Lafette cradle does not.
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 30; // hand traverse, no gearing
    gun = world_builder.spawn_object(world, world_coords, "mg151_20", false);
    gun.ai.equipper = z;
    gun.ai.smoke_on_fire = true;
    gun.ai.smoke_type = "cannon";
    gun.ai.smoke_offset = [(-(40)), 0];
    // 750 rpm would fill the map with brass. the Drilling does the same.
    gun.ai.spawn_case = false;
    z.ai.primary_weapon = gun;
    // one 200-round belt. the triple mount is 25s for three belts.
    z.ai.primary_weapon_reload_speed = 15;
    z.ai.primary_turret = true;
    z.no_save = true;
    return z;
});
