/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 */

import * as random from "../ts_compat/random.js";
import * as math_2d from "../engine/math_2d.js";
import * as penetration_calculator from "../engine/penetration_calculator.js";
import * as world_builder from "../engine/world_builder.js";

export class AIProjectile {
    owner: any;
    flightTime: number;
    starting_coords: any;
    maxTime: number;
    ignore_list: any[];
    last_collision_check: number;
    collision_check_interval: number;
    projectile_type: any;
    weapon: any;
    shooter: any;
    speed: number;
    indirect_fire_mode: boolean;

    constructor(owner: any) {
        this.owner = owner;
        this.flightTime = 0.;

        // initial coordinates for the bullet. set when fired
        // used for distance calculation for penetration testing
        this.starting_coords = null;

        // max flight time. set by gun when fired
        this.maxTime = 5.;
        this.ignore_list = [];

        // variables for collision checks
        this.last_collision_check = 0;
        this.collision_check_interval = 0.01; // this seems to be plenty

        // matches up with the projectile_data dict in penetration_calculator.ts
        this.projectile_type = null;


        // the weapon that created this
        this.weapon = null;
        // the equipper of the gun that fired the projectile. this can be a human or a turret
        this.shooter = null;

        // speed in game units per second
        this.speed = 0;

        // indirect fire mode ignores collision
        this.indirect_fire_mode = false;
    }

    //---------------------------------------------------------------------------
    contact_effect(): void {
        // add the shrapnel
        const target_coords = math_2d.moveAlongVector(this.speed, this.owner.world_coords, this.owner.heading, 2);
        const shrapnel_count = penetration_calculator.projectile_data[this.projectile_type]['shrapnel_count'];
        const contact_effect = penetration_calculator.projectile_data[this.projectile_type]['contact_effect'];
        const explosion_radius = penetration_calculator.projectile_data[this.projectile_type]['explosion_radius'];
        if (contact_effect.indexOf('HEAT') !== -1) {
            world_builder.spawn_flash(this.owner.world, this.owner.world_coords, math_2d.get_heading_from_rotation(this.owner.rotation_angle));
            world_builder.spawn_heat_jet(this.owner.world, this.owner.world_coords, target_coords, shrapnel_count, contact_effect, this.shooter, this.weapon);
            world_builder.spawn_sparks(this.owner.world, this.owner.world_coords, random.randint(1, 5));
        } else if (contact_effect === 'explosion') {
            const visual_caliber = penetration_calculator.projectile_diameter(this.owner);
            const row = penetration_calculator.projectile_data[this.projectile_type];
            const fragment_range = Number(row['fragment_range']) || 0;
            const he_filler_grams = Number(row['he_filler_grams']) || 0;
            this.owner.world.create_explosion(
                this.owner.world_coords, explosion_radius, shrapnel_count,
                this.shooter, this.weapon, 0.5, 1,
                fragment_range > 0 ? fragment_range : null,
                null, 0, visual_caliber, he_filler_grams,
            );
        } else {
            console.log('ERROR - projectile ai contact_effect not recognized: ', contact_effect);
        }

        // remove the projectile
        // this also stops code execution for this object as its not anywhere else
        this.owner.world.remove_queue.push(this.owner);
    }

    //---------------------------------------------------------------------------
    update(): void {
        // update
        const time_passed = this.owner.world.time_passed_seconds;

        this.flightTime += time_passed;
        if (this.flightTime > this.maxTime) {
            if (penetration_calculator.bursts_on_contact(this.projectile_type)) {
                this.contact_effect();
            } else {
                world_builder.spawn_object(this.owner.world, this.owner.world_coords, 'dirt', true);
                // remove from world
                this.owner.world.remove_queue.push(this.owner);
            }
        } else {

            // move along path
            this.owner.world_coords = math_2d.moveAlongVector(this.speed, this.owner.world_coords, this.owner.heading, time_passed);

            if (this.indirect_fire_mode) {
                // indirect fire mode ignores collision, so no further processing needed
                return;
            }

            // check collision
            if (this.flightTime > this.last_collision_check + this.collision_check_interval) {
                this.last_collision_check = this.flightTime;
                const objects = this.owner.world.grid_manager.get_projectile_collision_objects(this.owner);
                const collide_obj = this.owner.world.check_collision_return_object(this.owner, this.ignore_list, objects, true);
                if (collide_obj !== null) {

                    // update hit counter
                    if (this.weapon.is_gun) {
                        this.weapon.ai.rounds_hit += 1;
                    }

                    // HEAT and other contact bursts go off on the skin.
                    // HE against a vehicle is handed over so the plate can be
                    // tested. Infantry, buildings, and anything else still burst here.
                    // APHE (internal_burst) is handed over like inert shot.
                    const explosive_armor = (
                        collide_obj.is_vehicle
                        && penetration_calculator.is_explosive(this.owner)
                    );
                    if (
                        penetration_calculator.bursts_on_contact(this.projectile_type)
                        && explosive_armor === false
                    ) {
                        this.contact_effect();
                    } else {
                        // tell the object that there has been a collision
                        const hit_vehicle = collide_obj.is_vehicle;
                        const unoccupied = hit_vehicle && !collide_obj.ai.check_if_vehicle_is_occupied();
                        if (unoccupied && random.randint(0, 1) === 0) {
                            // 50% chance unoccupied vehicle does not block the shot
                            // this is needed so that unoccupied vehicles don't excessively block shots as
                            // the ai does not target unoccupied vehicles.
                            this.ignore_list.push(collide_obj);
                        } else {
                            collide_obj.ai.handle_event("collision", this.owner);
                            if (hit_vehicle) {
                                // vehicles will remove or redirect projectiles based on penetration
                                // pass
                            } else {
                                if (penetration_calculator.check_passthrough(
                                    this.owner, collide_obj
                                )) {
                                    // add the collided object to ignore list so we don't hit it again
                                    // this is mostly to deal with buildings where we would hit it a ton of times
                                    this.ignore_list.push(collide_obj);
                                } else {
                                    // bullet stuck in something. remove bullet from world
                                    this.owner.world.remove_queue.push(this.owner);
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
