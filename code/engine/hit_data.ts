/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : this records all the data for a hit on a vehicle or other object
 * - should contain data ONLY, not object references
 */

import * as math_2d from "./math_2d.js";
import { py_round } from "../ts_compat/python_semantics.js";

export class HitData {
    // Hit Data
    position_offset: any;
    rotation_offset: any;
    projectile_name: any;
    projectile_shooter: any;
    projectile_weapon: any;
    distance: any;
    hit_object_name: any;
    penetrated: any;
    hit_side: any;
    hit_compartment: any;
    result: any;
    penetration_value: any;
    armor_value: any;

    constructor(hit_object: any, projectile: any, penetrated: any, hit_side: any, distance: any, hit_compartment: any, result: any, penetration_value: any, armor_value: any) {
        // calculate offsets. this is used later to display a visual representation of the hit
        const offsets = math_2d.calculate_offset_coords_and_rotation(hit_object.world_coords, hit_object.rotation_angle, projectile.world_coords, projectile.rotation_angle);
        this.position_offset = offsets[0];
        this.rotation_offset = offsets[1];

        // - projectile data -
        this.projectile_name = projectile.ai.projectile_type;
        this.projectile_shooter = projectile.ai.shooter;
        this.projectile_weapon = projectile.ai.weapon;

        // distance the projectile traveled to make the hit
        this.distance = py_round(distance, 1);

        // - hit data -
        this.hit_object_name = hit_object.name;
        // bool. did it penetrate
        this.penetrated = penetrated;
        // string, the side that was hit
        this.hit_side = hit_side;
        // string, the vehicle compartment hit
        this.hit_compartment = hit_compartment;

        // what happened because of the hit (damage effects)
        this.result = result;

        this.penetration_value = penetration_value;
        this.armor_value = py_round(armor_value, 2);
    }
}
