/**
 *
 * bm_13n_zis_151_turret object definition
 *
 * repo : https://github.com/openmarmot/twe
 *
 * BM-13N 8-rail / 16-rocket launcher on the ZiS-151 bed. The rail
 * sprite points up. Pivot is the turntable at the center of
 * bm_13n_launcher_rack.png.
 */

import { py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export const create = register_object("bm_13n_zis_151_turret")(function create(world: any, world_coords: any): any {
    let z: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["bm_13n_launcher_rack"], AITurret);
    z.name = "BM-13N Launcher";
    z.ai.gun_sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    z.is_turret = true;
    z.collision_radius = 14;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 8;
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [0, 0, 0]);
    py_set(z.ai.turret_armor, "left", [0, 0, 0]);
    py_set(z.ai.turret_armor, "right", [0, 0, 0]);
    py_set(z.ai.turret_armor, "front", [0, 0, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    // launcher sits on the bed behind the cab
    z.ai.position_offset = [28, 0];
    z.image_rotation_offset = [0, 18];
    // manual traverse about 10 degrees either side. elevation +8 to +45
    // is not modeled.
    z.ai.rotation_range = [(-(10)), 10];
    z.ai.rotation_speed = 5; // handwheel
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, "132mm_bm13n", false);
    z.ai.primary_weapon.ai.equipper = z;
    z.ai.primary_weapon.ai.smoke_on_fire = true;
    z.ai.primary_weapon.ai.smoke_type = "rocket";
    z.ai.primary_weapon.ai.smoke_offset = [(-(80)), 0];
    z.ai.primary_weapon.ai.spawn_case = false;
    z.ai.primary_turret = true;
    // historical rail reload is several minutes. practical in-game is 90 s.
    z.ai.primary_weapon_reload_speed = 90;
    z.no_save = true;
    return z;
});
