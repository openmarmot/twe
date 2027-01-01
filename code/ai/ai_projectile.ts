import * as math_2d from "../engine/math_2d.js";
import * as penetration_calculator from "../engine/penetration_calculator.js";
import * as world_builder from "../engine/world_builder.js";
import * as swept_collision from "../engine/swept_collision.js";
import * as random from "../ts_compat/random.js";

export class AIProjectile {
    owner: any;
    flightTime: number;
    starting_coords: any;
    maxTime: number;
    ignore_list: any[];
    projectile_type: any;
    weapon: any;
    shooter: any;
    speed: number;
    indirect_fire_mode: boolean;
    penetration_remaining: any;
    penetration_start: any;
    damage_scale: number;
    fragment_pen_scale: any;
    inside_wall: any;
    sweep_from: number[];

    constructor(owner: any) {
        this.owner = owner;
        this.flightTime = 0.;

        // initial coordinates for the bullet. set when fired
        // used for distance calculation for penetration testing
        this.starting_coords = null;

        // max flight time. set by gun when fired
        this.maxTime = 5.;
        this.ignore_list = [];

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

        this.penetration_remaining = null;
        this.penetration_start = null;
        this.damage_scale = 1;
        this.fragment_pen_scale = 1;
        this.inside_wall = null;
        this.sweep_from = [0, 0];
    }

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

        this.owner.world.remove_queue.push(this.owner);
    }

    update(): void {
        const time_passed = this.owner.world.time_passed_seconds;

        this.flightTime += time_passed;
        if (this.flightTime > this.maxTime) {
            if (penetration_calculator.bursts_on_contact(this.projectile_type)) {
                this.contact_effect();
            } else {
                world_builder.spawn_object(this.owner.world, this.owner.world_coords, 'dirt', true);
                this.owner.world.remove_queue.push(this.owner);
            }
        } else {
            this.sweep_from[0] = this.owner.world_coords[0];
            this.sweep_from[1] = this.owner.world_coords[1];
            this.owner.world_coords = math_2d.moveAlongVector(this.speed, this.owner.world_coords, this.owner.heading, time_passed);

            if (this.indirect_fire_mode) {
                return;
            }

            swept_collision.resolve_swept_projectile(
                this.owner, this.sweep_from, this.owner.world_coords
            );
        }
    }
}
