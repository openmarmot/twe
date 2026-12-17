/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * multi-barrel mounts use AIGunMulti in ai_gun_multi.ts.
 * The turret still holds one weapon, and the gunner still calls fire() once.
 */

import * as random from "../ts_compat/random.js";
import { copy } from "../ts_compat/copy.js";
import { py_round } from "../ts_compat/python_semantics.js";
import * as math_2d from "../engine/math_2d.js";
import * as world_builder from "../engine/world_builder.js";
import * as penetration_calculator from "../engine/penetration_calculator.js";
import * as log from "../engine/log.js";

void random;

// global variables

const WATCHED_PROJECTILE_TYPES = new Set([
    'Sprgr_30_grenade',
    'PzGr_30_grenade',
]);

export class AIGun {
    owner: any;
    magazine: any;
    last_fired_time: number;
    rate_of_fire: number;
    reload_speed: number;
    bullet_diameter: number;
    muzzle_velocity: number;
    mechanical_accuracy: number;
    mechanical_accuracy_deg: number;
    range: number;
    indirect_range: number;
    minimum_range: number;
    calculated_range: number;
    rounds_fired: number;
    rounds_hit: number;
    rounds_fired_type: Record<string, number>;
    equipper: any;
    type: string;
    smoke_on_fire: boolean;
    smoke_type: string;
    smoke_offset: number[];
    spawn_case: boolean;
    use_antitank: boolean;
    use_antipersonnel: boolean;
    damaged: boolean;
    action_jammed: boolean;
    direct_fire: boolean;
    indirect_fire: boolean;
    indirect_fire_mode: boolean;
    scope: boolean;
    scope_magnification: number;
    bipod: boolean;

    constructor(owner: any) {
        this.owner = owner;

        // The magazine that is loaded in the gun
        this.magazine = null;

        // time last fired
        this.last_fired_time = 0;

        // 60/(rate of fire in rounds per minute)
        this.rate_of_fire = 0.;

        // time in seconds it takes to reload
        // this is referenced by ai_human
        this.reload_speed = 15;

        // bullet diameter in mm (not used. yet!)
        this.bullet_diameter = 0;

        // muzzle velocity
        // this is in game units and sets the projectile speed
        // max currently is 1000
        this.muzzle_velocity = 1000;

        // mechanical accuracy from a stable mount. 0 is perfectly accurate
        // 0 is perfect. 5 is terrible
        // most rifles are 1
        this.mechanical_accuracy = 0;

        this.mechanical_accuracy_deg = 0.2; // used by turret calc

        // range - how far the bullet will go before hitting the ground
        // used by the ai and used to calculate projectile flight time.
        // this is esentially the max range for the weapon
        this.range = 0;
        this.indirect_range = 0;

        // minimum range - mostly used for indirect fire weapons
        this.minimum_range = 0;

        // this is set by the human firing the weapon and is a way to set the
        // vertical angle of the gun - basically how far the projectile will fly
        // this is the actual value used by the projectile
        this.calculated_range = 0;



        // internal counter of rounds fired
        this.rounds_fired = 0;
        this.rounds_hit = 0;

        // dict of projectile_type -> count fired (keyed by ai_projectile.projectile_type)
        this.rounds_fired_type = {};

        // the object that actually equipped this weapon. either a turret or a human
        // set by ai_human.event_inventory or worldbuilder for turrets
        this.equipper = null;

        // type pistol/rifle/semi auto rifle/submachine gun/assault rifle/machine gun/antitank launcher
        this.type = '';

        // spawns smoke when fired
        this.smoke_on_fire = false;
        this.smoke_type = 'none';
        this.smoke_offset = [0, 0];

        // spawn a bullet casing when fired
        this.spawn_case = true;

        // gives the AI hints on how to use this weapon
        this.use_antitank = false;
        this.use_antipersonnel = false;

        this.damaged = false; // gun is damaged and cannot operate
        this.action_jammed = false; // gun action is jammed witha shell in the chamber


        // what type of fire mode the weapon supports
        this.direct_fire = true;
        this.indirect_fire = false;

        // indirect fire weapons can set this to true to fire projectiles that don't have collision checking
        this.indirect_fire_mode = false;

        this.scope = false;
        // this is in x powers. for example 3.5 for 3.5x magnification
        this.scope_magnification = 0;

        // bipod. used for human accuracy checks
        this.bipod = false;
    }

    //---------------------------------------------------------------------------
    check_if_can_fire(): boolean {
        // bool as to whether the gun can fire
        // used externally and by the fire function
        if (this.damaged || this.action_jammed) {
            return false;
        }

        if (this.magazine !== null) {
            if (this.owner.world.world_seconds - this.last_fired_time > this.rate_of_fire) {
                if (this.magazine.ai.projectiles.length > 0) {
                    return true;
                }
            }
        }

        return false;
    }

    //---------------------------------------------------------------------------
    fire(): void {
        // fire the gun. run check_if_can_fire first if you have calculations to do
        if (this.check_if_can_fire()) {

            // a rare error that i don't understand yet
            if (this.equipper === null || this.equipper === undefined) {
                log.add_data('error', 'ai_gun.fire ' + this.owner.name + ' equipper is none', true);
                return;
            }

            // update last fired tracker
            this.equipper.grid_square.last_gun_fired = this.owner.world.world_seconds;

            this.last_fired_time = this.owner.world.world_seconds;
            const projectile = this.magazine.ai.projectiles.pop();
            this.rounds_fired += 1;

            // track per projectile type (from ai_projectile)
            const pt = projectile.ai.projectile_type;
            if (!Object.prototype.hasOwnProperty.call(this.rounds_fired_type, pt)) {
                this.rounds_fired_type[pt] = 0;
            }
            this.rounds_fired_type[pt] += 1;

            if (WATCHED_PROJECTILE_TYPES.has(projectile.ai.projectile_type)) {
                const from_name = this.equipper ? this.equipper.name : 'unknown';
                log.add_data('info', "Watched projectile '" + projectile.ai.projectile_type + "' fired by " + this.owner.name + " from " + from_name, true);
            }

            projectile.ai.weapon = this.owner;
            projectile.ai.shooter = this.equipper;
            projectile.ai.ignore_list = this.owner.world.generate_ignore_list(this.equipper);
            projectile.world_coords = copy(this.equipper.world_coords);
            projectile.ai.starting_coords = copy(this.equipper.world_coords);
            projectile.ai.maxTime = this.calculated_range / projectile.ai.speed;
            projectile.rotation_angle = this.owner.rotation_angle;
            projectile.heading = math_2d.get_heading_from_rotation(this.owner.rotation_angle);
            projectile.ai.speed = this.muzzle_velocity;
            projectile.ai.indirect_fire_mode = this.indirect_fire_mode;

            this.owner.world.add_queue.push(projectile);

            // spawn smoke
            if (this.smoke_on_fire) {
                if (this.smoke_type === 'rocket') {
                    const heading = math_2d.get_heading_from_rotation(this.owner.rotation_angle);
                    world_builder.spawn_smoke_cloud(this.owner.world, this.equipper.world_coords, heading);
                    let coords = math_2d.moveAlongVector(-15, this.equipper.world_coords, heading, 1);
                    world_builder.spawn_smoke_cloud(this.owner.world, coords, heading);
                    coords = math_2d.moveAlongVector(-15, coords, heading, 1);
                    world_builder.spawn_smoke_cloud(this.owner.world, coords, heading);
                    coords = math_2d.moveAlongVector(-15, coords, heading, 1);
                    world_builder.spawn_smoke_cloud(this.owner.world, coords, heading);
                } else if (this.smoke_type === 'cannon') {
                    const left_heading = math_2d.get_heading_from_rotation(
                        math_2d.get_normalized_angle(this.owner.rotation_angle - 90));
                    const right_heading = math_2d.get_heading_from_rotation(
                        math_2d.get_normalized_angle(this.owner.rotation_angle + 90));
                    const coords = math_2d.calculate_relative_position(
                        this.equipper.world_coords, this.owner.rotation_angle, this.smoke_offset);
                    world_builder.spawn_smoke_cloud(this.owner.world, coords, left_heading, 3);
                    world_builder.spawn_smoke_cloud(this.owner.world, coords, right_heading, 3);
                    world_builder.spawn_flash(this.owner.world, coords,
                        math_2d.get_heading_from_rotation(this.owner.rotation_angle));
                }
            }

            // spawn bullet case
            if (this.spawn_case) {
                if (penetration_calculator.projectile_data[projectile.ai.projectile_type]['case_material'] === 'steel') {
                    const z = world_builder.spawn_object(this.owner.world, this.equipper.world_coords, 'steel_case', true);
                    z.heading = math_2d.get_heading_from_rotation(projectile.rotation_angle - 90);
                } else if (penetration_calculator.projectile_data[projectile.ai.projectile_type]['case_material'] === 'brass') {
                    const z = world_builder.spawn_object(this.owner.world, this.equipper.world_coords, 'brass', true);
                    z.heading = math_2d.get_heading_from_rotation(projectile.rotation_angle - 90);
                }
            }

            // track weapon use
            const weapon_name = this.owner.name;
            if (!Object.prototype.hasOwnProperty.call(this.owner.world.weapon_use, weapon_name)) {
                this.owner.world.weapon_use[weapon_name] = 0;
            }
            this.owner.world.weapon_use[weapon_name] += 1;

            // handle special case for weapons that change appearance when empty
            if (this.magazine.ai.projectiles.length === 0) {
                if (this.owner.name.indexOf('panzerfaust') !== -1) {
                    // deactivate so no one else picks it up
                    this.owner.image_index = 1;
                    this.owner.is_handheld_antitank = false;
                    this.owner.no_save = true;
                    this.owner.no_update = true;
                }
            }
        }
    }

    //---------------------------------------------------------------------------
    get_accuracy(): string {
        // get the accuracy of the weapon

        if (this.rounds_fired === 0) {
            return "0.0%";
        }
        // Python f-string of round(x, 1) * 100. That product is a whole float,
        // and str() keeps the trailing .0.
        const pct = py_round(this.rounds_hit / this.rounds_fired, 1) * 100;
        if (Number.isInteger(pct)) {
            return pct.toFixed(1) + "%";
        }
        return String(pct) + "%";
    }

    //---------------------------------------------------------------------------
    update(): void {
        // update
    }
}
