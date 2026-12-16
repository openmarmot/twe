/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 */

import { copy } from "../ts_compat/copy.js";
import * as random from "../ts_compat/random.js";
import { PyError } from "../ts_compat/python_semantics.js";
import * as math_2d from "../engine/math_2d.js";
import * as world_builder from "../engine/world_builder.js";

export class AIThrowable {
    owner: any;
    thrown: boolean;
    collided: boolean;
    flightTime: number;
    max_flight_time: number;
    max_speed: number;
    speed: number;
    range: number;
    ignore_list: any[];
    has_fuse: boolean;
    fuse_active: boolean;
    fuse_active_time: number;
    fuse_max_time: number;
    explosive: boolean;
    shrapnel_count: number;
    explosion_radius: number;
    lethal_radius: any;
    edge_power: number;
    fragment_range: number;
    min_range: number;
    explode_on_contact: boolean;
    unreliable_contact_fuse: boolean;
    flammable: boolean;
    flame_amount: number;
    heat: boolean;
    heat_projectile_type: any;
    equipper: any;
    redirected: boolean;
    use_antitank: boolean;
    use_antipersonnel: boolean;
    on_vehicle: boolean;
    vehicle: any;

    constructor(owner: any) {
        this.owner = owner;

        // whether the grenade is active or inactive
        this.thrown = false;

        // whether the grenade collided with something
        this.collided = false;

        // time in flight
        this.flightTime = 0;
        // max flight time, basically the fuse length
        this.max_flight_time = 3.;

        // default speed
        this.max_speed = 0;

        // current speed
        this.speed = 0;

        // this is checked by ai_human when determining if a grenade throw is in range
        this.range = 310;

        // objects to ignore for collision purposes
        this.ignore_list = [];

        this.has_fuse = false;
        this.fuse_active = false;
        this.fuse_active_time = 0;
        this.fuse_max_time = 5;

        // does this object explode?
        this.explosive = false;
        // amount of shrapnel (basically grenade power)
        this.shrapnel_count = 0;
        // blast casualty radius. power falls to edge_power here.
        this.explosion_radius = 15;
        // inside this, a standing man is killed. None uses the shell curve:
        // 100 at the center, 0 at explosion_radius.
        this.lethal_radius = null;
        // power at the casualty edge. 0 is a scratch. 40 is a wound.
        this.edge_power = 0;
        // how far splinters travel, in game units. 0 keeps the short shell cloud.
        this.fragment_range = 0;
        // closest an infantryman will throw this. vehicle throws still close to 60.
        this.min_range = 150;

        // explode when it hits something
        this.explode_on_contact = false;
        this.unreliable_contact_fuse = false;

        // does this object result in a fire
        this.flammable = false;
        // number of flame areas
        this.flame_amount = 0;

        // is the objecct a HEAT projectile
        this.heat = false;
        this.heat_projectile_type = null; // matches up with the projectile_data dict in penetration_calculator.py

        // the object (human) that actually equipped this weapon
        // set by ai_human.event_inventory
        this.equipper = null;

        this.redirected = false;

        // gives the AI hints on how to use this weapon
        this.use_antitank = false;
        this.use_antipersonnel = false;

        // this is when the throwable is stuck on a vehicle and is moving with it
        this.on_vehicle = false;
        this.vehicle = null;
    }

    //---------------------------------------------------------------------------
    handle_explosion(): void {
        // handles all the various explosion types and effects

        if (this.explosive) {
            this.explode();
        }
        if (this.flammable) {
            this.explode_flame();
        }
        if (this.heat) {
            this.explode_heat();
        }

        if (this.on_vehicle) {
            this.vehicle.ai.handle_event('throwable_explosion_on_top_of_vehicle', this.owner);
        }

        this.owner.world.remove_queue.push(this.owner);
    }

    //---------------------------------------------------------------------------
    explode(): void {
        let fragment_range = null;
        if (this.fragment_range > 0) {
            fragment_range = this.fragment_range;
        }
        this.owner.world.create_explosion(
            this.owner.world_coords,
            this.explosion_radius,
            this.shrapnel_count,
            this.equipper,
            this.owner,
            0.5,
            1,
            fragment_range,
            this.lethal_radius,
            this.edge_power,
        );
    }

    //---------------------------------------------------------------------------
    set_flight_distance(distance: number): void {
        // land a time-fuse grenade at distance. contact weapons are unchanged.
        if (this.has_fuse === false || this.explode_on_contact) {
            return;
        }
        if (this.max_speed <= 0) {
            return;
        }
        if (distance > this.range) {
            distance = this.range;
        }
        if (distance < 0) {
            distance = 0;
        }
        this.max_flight_time = distance / this.max_speed;
    }

    //---------------------------------------------------------------------------
    explode_flame(): void {
        const flame_radius = 20;
        this.owner.world.create_fire(this.owner.world_coords, this.flame_amount, flame_radius, 10, 5);
    }

    //---------------------------------------------------------------------------
    explode_heat(): void {
        const target_coords = math_2d.moveAlongVector(this.speed, this.owner.world_coords, this.owner.heading, 2);
        world_builder.spawn_flash(this.owner.world, this.owner.world_coords, math_2d.get_heading_from_rotation(this.owner.rotation_angle));
        world_builder.spawn_heat_jet(this.owner.world, this.owner.world_coords, target_coords, 1, this.heat_projectile_type, this.equipper, this.owner);
        world_builder.spawn_sparks(this.owner.world, this.owner.world_coords, random.randint(1, 5));
    }

    //---------------------------------------------------------------------------
    redirect(target_coords: any): void {
        // redirect/rethrow after grenade has been thrown
        this.on_vehicle = false;
        this.vehicle = null;
        // grenade should already be thrown
        if (this.thrown === false) {
            console.log('grenade error, redirect w/o thrown');
        }

        this.owner.rotation_angle = math_2d.get_rotation(this.owner.world_coords, target_coords);
        this.owner.heading = math_2d.get_heading_vector(this.owner.world_coords, target_coords);
        this.collided = true;
        this.speed = 190;
        // Python attribute. AIThrowable.__init__ never sets maxTime.
        // The shovel defs assign it. A grenade that never did raises AttributeError.
        const self: any = this;
        if (!Object.prototype.hasOwnProperty.call(self, "maxTime")) {
            throw new PyError("AttributeError", "'AIThrowable' object has no attribute 'maxTime'");
        }
        self.maxTime -= self.flightTime;
        // subtract a little extra for the time it takes to pick it up
        self.maxTime -= 0.5;
        this.flightTime = 0;
        this.redirected = true;

        // clear the ignore list so it can collide with anything
        this.ignore_list = [];
    }

    //---------------------------------------------------------------------------
    throw(): void {
        // throw the object
        if (this.equipper !== null) {
            if (this.equipper.is_human) {
                this.ignore_list = [];
                for (const human of this.equipper.ai.squad.faction_tactical.allied_humans) {
                    this.ignore_list.push(human);
                }
            }
        }
        this.thrown = true;
        this.flightTime = 0;
        this.speed = this.max_speed;

        if (this.has_fuse) {
            this.fuse_active = true;
            this.fuse_active_time = 0;
        }
    }

    //---------------------------------------------------------------------------
    update(): void {
        // overrides base update
        const time_passed = this.owner.world.time_passed_seconds;

        if (this.has_fuse) {
            if (this.fuse_active) {
                this.fuse_active_time += time_passed;

                if (this.fuse_active_time > this.fuse_max_time) {
                    this.handle_explosion();
                    return;
                }
            }
        }

        if (this.thrown) {
            this.flightTime += time_passed;
            if (this.flightTime > this.max_flight_time) {

                if (this.explode_on_contact) {
                    if (this.unreliable_contact_fuse) {
                        if (random.randint(0, 1) === 1) {
                            this.handle_explosion();
                        } else {
                            // contact explosion failed, just reset the grenade
                            this.thrown = false;
                            this.flightTime = 0;
                            this.speed = this.max_speed;
                        }
                    } else {
                        this.handle_explosion();
                    }
                } else {

                    // reset. should stop movement
                    this.thrown = false;
                    this.flightTime = 0;
                    this.speed = this.max_speed;
                }
            } else {
                if (this.on_vehicle) {
                    // moves with the vehicle it is on
                    this.owner.world_coords = copy(this.vehicle.world_coords);
                } else {

                    // move along path
                    this.owner.world_coords = math_2d.moveAlongVector(this.speed, this.owner.world_coords, this.owner.heading, time_passed);

                    // give it a little time to get away from the thrower
                    if (this.flightTime > 0.1) {
                        const objects = this.owner.grid_square.wo_objects_projectile_collision;
                        const hit_object = this.owner.world.check_collision_return_object(this.owner, this.ignore_list, objects, true);
                        if (hit_object !== null) {
                            if (this.explode_on_contact) {
                                if (this.unreliable_contact_fuse) {
                                    if (random.randint(0, 1) === 1) {
                                        this.handle_explosion();
                                    } else {
                                        // contact explosion failed, just reset the grenade
                                        this.thrown = false;
                                        this.flightTime = 0;
                                        this.speed = this.max_speed;
                                    }
                                } else {
                                    this.handle_explosion();
                                }

                            } else {

                                if (hit_object.is_vehicle) {
                                    // chance to get stuck on vehicle
                                    if (random.randint(0, 1) === 1) {
                                        this.on_vehicle = true;
                                        this.vehicle = hit_object;
                                        return;
                                    }
                                }

                                // just stop the grenade. maybe some spin or reverse movement?
                                if (this.redirected === false) {
                                    this.speed = -20;
                                    this.flightTime = this.max_flight_time - 1;

                                    // clear the ignore list so it can collide with anything but what it just hit
                                    this.ignore_list = [hit_object];

                                } else {
                                    // basically give it another chance to collide
                                    this.redirected = false;
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
