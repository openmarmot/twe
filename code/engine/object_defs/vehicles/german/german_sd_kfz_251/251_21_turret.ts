/**
 * 
 * 251_21_turret object definition
 * 
 * repo : https://github.com/openmarmot/twe
 * 
 * notes :
 * The Drilling sat on a pedestal in the passenger compartment.
 * Traverse is a full circle, shoulder aimed, -5 to +49 degrees.
 * Elevation is not modeled. The sprite is the 251 pintle shield until
 * the Drilling shield is drawn.
 * US report: 3x telescope, 8 degree field. That sight is not its own object.
 */

import { py_iter, py_set } from "../../../../../ts_compat/py_runtime.js";
import * as world_builder from "../../../../../engine/world_builder.js";
import { WorldObject } from "../../../../../engine/world_object.js";
import { AITurret } from "../../../../../ai/ai_turret.js";
import { register_object } from "../../../../../engine/object_registry.js";

export function _create(world: any, world_coords: any, weapon_id: any, name: any) {
    let z: any;
    let sight: any;
    let barrel: any;

    // !! note - turrets should be spawned with spawn TRUE as they are always in world
    z = new WorldObject(world, ["sd_kfz_251_mg34_turret", "sd_kfz_251_mg34_turret"], AITurret);
    z.name = name;
    z.is_turret = true;
    z.collision_radius = 5;
    // 3x, 8 degree field, from the US Aberdeen report on the captured mount
    sight = world_builder.spawn_object(world, world_coords, "optic_iron_sights", false);
    sight.name = "3x telescopic sight";
    sight.ai.magnification = 3;
    sight.ai.field_of_view = 8;
    sight.ai.optical_quality = 1.0;
    z.ai.gun_sight = sight;
    z.ai.small = true;
    z.ai.vehicle_mount_side = "top";
    z.ai.turret_accuracy = 4;
    // shield thickness is not from a measured plate. the mount was a light shield.
    py_set(z.ai.turret_armor, "top", [0, 0, 0]);
    py_set(z.ai.turret_armor, "bottom", [8, 0, 0]);
    py_set(z.ai.turret_armor, "left", [6, 20, 0]);
    py_set(z.ai.turret_armor, "right", [6, 20, 0]);
    py_set(z.ai.turret_armor, "front", [8, 20, 0]);
    py_set(z.ai.turret_armor, "rear", [0, 0, 0]);
    // passenger compartment, aft of the driver's roof. positive x is rearward.
    z.ai.position_offset = [18, 0];
    z.ai.rotation_range = [(-(360)), 360];
    z.ai.rotation_speed = 40; // shoulder traverse, no gearing
    z.ai.primary_weapon = world_builder.spawn_object(world, world_coords, weapon_id, false);
    z.ai.primary_weapon.ai.equipper = z;
    for (barrel of py_iter(z.ai.primary_weapon.ai.barrels)) {
        barrel.ai.equipper = z;
    }
    // one action changes all three belts
    z.ai.primary_weapon_reload_speed = 25;
    z.ai.primary_turret = true;
    z.no_save = true;
    return z;
}
export const create = register_object("251_21_turret")(function create(world: any, world_coords: any): any {
    return _create(world, world_coords, "mg151_20_drilling", "Sd.Kfz.251/21 Turret");
});
export const create_15 = register_object("251_21_15_turret")(function create_15(world: any, world_coords: any): any {
    return _create(world, world_coords, "mg151_15_drilling", "Sd.Kfz.251/21 Turret");
});
