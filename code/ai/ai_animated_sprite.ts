/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : sprite that spins for awhile or moves or whatever
 */

import * as math_2d from "../engine/math_2d.js";

export class AIAnimatedSprite {
    owner: any;
    alive: boolean;
    alive_time_max: number;
    alive_time: number;
    rotate_time_max: number;
    rotation_speed: number;
    move_time_max: number;
    heading_from_rotation: boolean;
    speed: number;
    self_remove: boolean;
    only_remove_when_not_visible: boolean;
    self_delete_when_not_visible: boolean;

    constructor(owner: any) {
        this.owner = owner;

        // determines if the update code is active
        this.alive = true;

        // how long it animates
        this.alive_time_max = 5;

        // actual time the object has been alive
        this.alive_time = 0;

        // how long it rotates
        this.rotate_time_max = 3;

        // rotation speed per second
        this.rotation_speed = 400;

        // how long it moves along its heading
        this.move_time_max = 2;

        // if true the heading is updated when rotation is updated
        this.heading_from_rotation = false;

        this.speed = 50;

        // remove from world when alive time runs out
        this.self_remove = false;

        // set to true to only remove when not visible
        this.only_remove_when_not_visible = false;

        // set when the object is ready to be deleted as soon as it is not visible
        this.self_delete_when_not_visible = false;
    }

    // ---------------------------------------------------------------------------
    update(): void {

        // performance optimization
        if (this.owner.world.fps < this.owner.world.minimum_fps) {
            if (!this.owner.grid_square.visible) {
                this.owner.wo_stop();
                return;
            }
        }

        if (this.self_delete_when_not_visible) {
            if (this.owner.grid_square.visible === false ||
                this.owner.world.scale < this.owner.minimum_visible_scale) {
                this.owner.wo_stop();
                return;
            }
            this.park_finished_decal();
            return;
        }

        if (this.alive) {
            const time_passed = this.owner.world.time_passed_seconds;

            this.alive_time += time_passed;

            if (this.alive_time > this.alive_time_max) {
                this.alive = false;

                // self terminate
                if (this.self_remove) {
                    if (this.only_remove_when_not_visible) {
                        this.self_delete_when_not_visible = true;
                        if (this.owner.grid_square.visible === false ||
                            this.owner.world.scale < this.owner.minimum_visible_scale) {
                            this.owner.wo_stop();
                            return;
                        }
                        this.park_finished_decal();
                    } else {
                        this.owner.wo_stop();
                        return;
                    }
                }

            } else {
                if (this.alive_time < this.rotate_time_max) {
                    this.owner.rotation_angle += this.rotation_speed * time_passed;

                    // normalize angles
                    this.owner.rotation_angle = math_2d.get_normalized_angle(this.owner.rotation_angle);

                    if (this.heading_from_rotation) {
                        this.owner.heading = math_2d.get_heading_from_rotation(this.owner.rotation_angle);
                    }

                    // reset immage as rotation has changed
                    this.owner.reset_image = true;
                }

                if (this.alive_time < this.move_time_max) {
                    // move along heading
                    this.owner.world_coords = math_2d.moveAlongVector(this.speed, this.owner.world_coords, this.owner.heading, time_passed);
                }
            }
        }
    }

    // ---------------------------------------------------------------------------
    park_finished_decal(): void {
        // Animation/lifetime is done. Leave the per-tick update list and wait
        // for World's slow pending_decal_cleanup sweep to drop the sprite
        // once it is off-screen or zoomed out.
        const owner = this.owner;
        const world = owner.world;
        if (world === null || world === undefined) {
            return;
        }
        if (owner.no_update === false && world.grid_manager !== undefined) {
            world.grid_manager.set_object_no_update(owner, true);
        } else {
            owner.no_update = true;
        }
        if (world.pending_decal_cleanup !== undefined) {
            world.pending_decal_cleanup.add(owner);
        }
    }

    // ---------------------------------------------------------------------------
}
