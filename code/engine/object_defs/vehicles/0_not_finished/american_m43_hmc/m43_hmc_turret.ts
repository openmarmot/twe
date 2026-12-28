/**
 *
 * m43_hmc_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * 8-inch M1 howitzer mount on the M43 rear deck. The barrel sprite
 * points up. Pivot is the trunnion, at the center of m43_hmc_gun.png.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("m43_hmc_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["m43_hmc_gun"], AITurret);
    z.name = "M43 HMC Gun";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_tzf_5f", false);
    z.is_turret = true;
    z.collision_radius = 16;
    z.ai.vehicle_mount_side = "front";
    z.ai.turret_accuracy = 2;
    // gun shield 12.7 mm at 45 degrees. top stays open with the fighting deck.
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [12.7, 90, 0]);
    py_set(z.ai.turret_armor, "left", [12.7, 0, 0]);
    py_set(z.ai.turret_armor, "right", [12.7, 0, 0]);
    py_set(z.ai.turret_armor, "front", [12.7, 45, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    // gun sits toward the rear of the lengthened HVSS hull
    z.ai.position_offset = [48, 0];
    z.ai.rotation_range = [(-(18)), 18];
    z.ai.rotation_speed = 5; // handwheel, heavy howitzer
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "203mm_m1", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "cannon";
    // drawn muzzle is about 110 px forward of the trunnion
    z.ai.primary_weapon.ai.smoke_offset = [(-(110.0)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    z.ai.primary_weapon_reload_speed = 60;
    z.no_save = true;
    return z;
});
