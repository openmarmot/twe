/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : hit marker
 */

import { copy } from "../ts_compat/copy.js";
import * as math_2d from "../engine/math_2d.js";

function same_list(a: any, b: any): boolean {
    // Python compares lists by value. JS compares them by reference.
    if (a === b) {
        return true;
    }
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
        return false;
    }
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) {
            return false;
        }
    }
    return true;
}

export class AIHitMarker {
    owner: any;
    hit_data: any;
    hit_object: any;
    last_position: number[];
    last_rotation: number;
    spawn_time: number;
    max_alive_time: number;
    self_remove: boolean;

    constructor(owner: any) {
        this.owner = owner;

        // hit_data object
        this.hit_data = null;

        this.hit_object = null;
        this.last_position = [0, 0];
        this.last_rotation = 0;

        this.spawn_time = 0;
        this.max_alive_time = 60;
        this.self_remove = false;
    }

    // ---------------------------------------------------------------------------
    setup(hit_obj: any, hit_data: any): void {
        // setup the hit market object
        // penetrated = bool whether it penetrated or not
        // side = string. what side was hit
        this.hit_object = hit_obj;
        this.hit_data = hit_data;
        if (hit_data.penetrated) {
            this.owner.image_index = 1;
            this.self_remove = true;
            this.spawn_time = this.owner.world.world_seconds;
        } else {
            this.self_remove = true;
            this.spawn_time = this.owner.world.world_seconds;
        }

        // make sure the initial angle is correct
        this.owner.reset_image = true;
        this.owner.rotation_angle = math_2d.get_normalized_angle(this.hit_object.rotation_angle + this.hit_data.rotation_offset);
        this.owner.world_coords = math_2d.calculate_relative_position(this.hit_object.world_coords, this.hit_object.rotation_angle, this.hit_data.position_offset);
    }

    // ---------------------------------------------------------------------------
    update(): void {
        this.update_physics();

        if (this.self_remove) {
            if (this.spawn_time + this.max_alive_time < this.owner.world.world_seconds) {
                this.owner.wo_stop();
            }
        }
    }

    // ---------------------------------------------------------------------------
    update_physics(): void {
        let moved = false;

        if (!same_list(this.last_position, this.hit_object.world_coords)) {
            moved = true;
            this.last_position = copy(this.hit_object.world_coords);
        } else if (this.last_rotation !== this.hit_object.rotation_angle) {
            moved = true;
            this.last_rotation = copy(this.hit_object.rotation_angle);
        }

        if (moved) {
            this.owner.reset_image = true;
            this.owner.rotation_angle = math_2d.get_normalized_angle(this.hit_object.rotation_angle + this.hit_data.rotation_offset);
            this.owner.world_coords = math_2d.calculate_relative_position(this.hit_object.world_coords, this.hit_object.rotation_angle, this.hit_data.position_offset);
        }
    }
}
