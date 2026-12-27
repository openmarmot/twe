/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : the turret for a tank, or the mg mount on a vehicle
 */

import { copy } from "../ts_compat/copy.js";
import * as random from "../ts_compat/random.js";
import * as math_2d from "../engine/math_2d.js";
import * as log from "../engine/log.js";
import * as penetration_calculator from "../engine/penetration_calculator.js";
import * as world_builder from "../engine/world_builder.js";

// global variables

function lists_equal(a: any, b: any): boolean {
    // Python list == compares values. JS === compares references.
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

export class AITurret {
    owner: any;
    turret_armor: Record<string, number[]>;
    vehicle_mount_side: string;
    turret_accuracy: number;
    turret_jammed: boolean;
    remote_operated: boolean;
    position_offset: number[];
    turret_rotation: number;
    rotation_change: number;
    aim_rotation: number | null;
    rotation_range: number[];
    rotation_speed: number;
    vehicle: any;
    last_vehicle_position: number[];
    last_vehicle_rotation: number;
    primary_turret: boolean;
    primary_weapon: any;
    coaxial_weapon: any;
    primary_weapon_reload_speed: number;
    coaxial_weapon_reload_speed: number;
    small: boolean;
    gun_sight: any;

    constructor(owner: any) {
        this.owner = owner;

        // [side][armor thickness,armor slope,spaced_armor_thickness]
        // slope 0 degrees is vertical, 90 degrees is horizontal
        // armor grade steel thickness in mm. standard soft aluminum/steel is a 0-1
        this.turret_armor = {};
        this.turret_armor["top"] = [0, 0, 0];
        this.turret_armor["bottom"] = [0, 0, 0];
        this.turret_armor["left"] = [0, 0, 0];
        this.turret_armor["right"] = [0, 0, 0];
        this.turret_armor["front"] = [0, 0, 0];
        this.turret_armor["rear"] = [0, 0, 0];

        // the side of the vehicle the turret is mounted on top/bottom/left/right/front/rear
        // most turrets should be mounted on the top
        this.vehicle_mount_side = "top";

        // turret accuracy. 0 is perfect accuracy
        // basically a measure of how easy/hard it is to aim
        this.turret_accuracy = 0;

        // this means that it can no longer rotate
        this.turret_jammed = false;

        // for remote operated machine guns - mostly german
        this.remote_operated = false;

        // offset to position it correctly on a vehicle. vehicle specific
        this.position_offset = [0, 0];

        // this is relative to the vehicle
        // really + or - a certain amount of degrees
        this.turret_rotation = 0;

        // gunner requested rotation change
        this.rotation_change = 0;

        // hull-relative aim used by AI / mouse traverse so a large dt cannot
        // step past the target. null while the player holds a manual traverse key.
        this.aim_rotation = null;

        // rotation range for the turret
        // full rotation is [-360,360]
        this.rotation_range = [-20, 20];

        // degrees per second at a full traverse command.
        // turret definitions override this.
        this.rotation_speed = 20;

        this.vehicle = null;
        this.last_vehicle_position = [0, 0];
        this.last_vehicle_rotation = 0;

        // very important!
        // whether this is the main/most important turret or not.
        // used by ai_human to determine actions
        this.primary_turret = false;

        // note - extra magazines/ammo should be stored in the vehicle inventory
        this.primary_weapon = null;
        this.coaxial_weapon = null;

        // these are here because reload speed is heavily affected by turret design
        this.primary_weapon_reload_speed = 0;
        this.coaxial_weapon_reload_speed = 0;

        // small mounts (hull MG balls, pintles) use a tight collision circle.
        // a low shot that crosses that circle is a vertical miss of the ball.
        this.small = false;

        this.gun_sight = null;
    }

    // ---------------------------------------------------------------------------
    calculate_accuracy(weapon: any): number {
        // calculate mechanical accuracy.

        // note most accuracy calculation should be done in ai_human_vehicle_gunner.calculate_turret_aim
        // this is smaller variations that get added when the bullet is fired

        const temp_heading = math_2d.get_heading_from_rotation(
            this.owner.rotation_angle
        );
        let far_coords = math_2d.moveAlongVector(
            1000, this.owner.world_coords, temp_heading, 1
        );

        let adjust_max = 0;
        adjust_max += weapon.ai.mechanical_accuracy;
        adjust_max += this.turret_accuracy;

        if (this.vehicle.ai.current_speed > 0) {
            adjust_max += 20;
        }
        if (this.vehicle.ai.current_speed > 100) {
            adjust_max += 30;
        }

        // apply adjustment
        far_coords = [
            far_coords[0] + random.uniform(-adjust_max, adjust_max),
            far_coords[1] + random.uniform(-adjust_max, adjust_max),
        ];

        // get the new angle
        return math_2d.get_rotation(this.owner.world_coords, far_coords);
    }

    // ---------------------------------------------------------------------------
    event_collision(event_data: any): void {
        // handle collision events for the turret

        if (event_data.is_projectile) {
            const projectile = event_data;
            const distance = math_2d.get_distance(
                this.owner.world_coords, projectile.ai.starting_coords
            );

            const extents = math_2d.get_collision_half_extents(
                this.owner
            );
            const half_length = extents[0];
            const half_width = extents[1];
            const hit = math_2d.calculate_hit_side(
                this.owner.rotation_angle,
                projectile.rotation_angle,
                this.owner.world_coords,
                projectile.world_coords,
                half_length,
                half_width,
            );
            const side = hit[0];
            const relative_angle = hit[1];
            const penetration_result = penetration_calculator.calculate_penetration(
                projectile,
                distance,
                "steel",
                this.turret_armor[side],
                side,
                relative_angle,
            );
            const penetration = penetration_result[0];
            const pen_value = penetration_result[1];
            const armor_value = penetration_result[2];
            const spaced_effect = penetration_result[3];
            let result = "";
            if (spaced_effect === "destabilized") {
                result = "destabilized by spaced armor";
            }

            let into_hull = false;
            let burst_already = false;
            if (penetration) {
                const handled = this.handle_penetration(
                    projectile, side, pen_value, armor_value, result
                );
                result = handled[0];
                into_hull = handled[1];
                burst_already = handled[2];
            } else {
                result = this.handle_non_penetration(
                    projectile, side, pen_value, armor_value, spaced_effect, result
                );
            }

            if (this.vehicle !== null) {
                this.vehicle.ai.add_hit_data(
                    projectile,
                    penetration,
                    side,
                    distance,
                    "Turret " + this.owner.name,
                    result,
                    pen_value,
                    armor_value,
                );
            }
            // hull line follows the turret line. a burst already logged above does not repeat.
            // HE bursts in this turret and does not continue as an intact shell.
            // the follow-through uses the hull's own frame: the turret may be
            // traversed, so its hit_side and relative_angle are not the hull's.
            if (into_hull && this.vehicle !== null) {
                const hull_extents = math_2d.get_collision_half_extents(this.vehicle);
                const hull_hit = math_2d.calculate_hit_side(
                    this.vehicle.rotation_angle,
                    projectile.rotation_angle,
                    this.vehicle.world_coords,
                    projectile.world_coords,
                    hull_extents[0],
                    hull_extents[1],
                );
                // burst_already is the keyword after armor_override, which stays None.
                this.vehicle.ai.projectile_hit_vehicle_body(
                    projectile, hull_hit[0], hull_hit[1], null, burst_already
                );
            } else if (penetration_calculator.is_explosive(projectile)) {
                projectile.ai.contact_effect();
            } else if (penetration) {
                projectile.wo_stop();
            }

        } else if (event_data.is_grenade) {
            console.log("bonk");
        } else {
            log.add_data(
                "error",
                "ai_turret event_collision - unhandled collision type"
                + event_data.name,
                true,
            );
        }
    }

    // ---------------------------------------------------------------------------
    handle_event(event: any, event_data: any): void {
        // overrides base handle_event
        // EVENT - text describing event
        // event_data - most likely a world_object but could be anything

        if (event === "add_inventory") {
            log.add_data(
                "Error", "ai_turret handle_event add_inventory not implemented", true
            );
        } else if (event === "collision") {
            this.event_collision(event_data);
        } else if (event === "remove_inventory") {
            log.add_data(
                "Error", "ai_turret handle_event remove_inventory not implemented", true
            );
        } else {
            console.log("Error: " + this.owner.name + " cannot handle event " + event);
        }
    }

    // ---------------------------------------------------------------------------
    strike_turret_crew(projectile: any): boolean {
        // one pass of a projectile through the crew serving this turret.
        //
        // Each occupied crewman is hit at 50%. Remote mounts have no crew in the
        // fragment path. Returns True when somebody was hit.
        if (this.vehicle === null || this.remote_operated) {
            return false;
        }
        let struck = false;
        for (const role of this.vehicle.ai.vehicle_crew) {
            if (role.role_occupied && role.turret === this.owner) {
                if (random.randint(0, 1) === 1) {
                    role.human.ai.handle_event("collision", projectile);
                    struck = true;
                }
            }
        }
        return struck;
    }

    // ---------------------------------------------------------------------------
    handle_spalling_damage(projectile: any, attempts: any = null, keep_all: boolean = false): number {
        // throw armor fragments at the crew serving this turret.
        //
        // attempts None is the near-miss roll: 1-3 tries, one in three kept.
        // A perforation passes an attempt count and keep_all, because the plug
        // is already inside. Returns how many fragments were spawned.
        if (attempts === null) {
            attempts = random.randint(1, 3);
            keep_all = false;
        }

        let spawned = 0;
        for (let _ = 0; _ < attempts; _++) {
            if (keep_all || random.randint(0, 2) === 0) {
                const shrapnel = world_builder.spawn_object(
                    this.owner.world, this.owner.world_coords, "projectile", false
                );
                shrapnel.ai.projectile_type = "shrapnel";
                shrapnel.name = "shrapnel";
                shrapnel.ai.starting_coords = copy(this.owner.world_coords);
                shrapnel.ai.shooter = projectile.ai.shooter;
                shrapnel.ai.weapon = projectile.ai.weapon;

                if (this.remote_operated === false && this.vehicle !== null) {
                    for (const role of this.vehicle.ai.vehicle_crew) {
                        if (role.role_occupied && role.turret === this.owner) {
                            if (random.randint(0, 1) === 1) {
                                role.human.ai.handle_event("collision", shrapnel);
                            }
                        }
                    }
                }
                spawned += 1;
            }
        }
        return spawned;
    }

    // ---------------------------------------------------------------------------
    handle_rotate_left(): void {
        // handle left rotation input
        if (this.turret_jammed === false) {
            this.rotation_change = 1;
            // manual traverse is not aimed at a stored target
            this.aim_rotation = null;
        }
    }

    // ---------------------------------------------------------------------------
    handle_rotate_right(): void {
        // handle right rotation input
        if (this.turret_jammed === false) {
            this.rotation_change = -1;
            this.aim_rotation = null;
        }
    }

    // ---------------------------------------------------------------------------
    handle_fire(): boolean {
        // fire the primary weapon
        if (this.primary_weapon.ai.check_if_can_fire()) {
            this.primary_weapon.rotation_angle = this.calculate_accuracy(
                this.primary_weapon
            );
            this.primary_weapon.ai.fire();
            this.vehicle.ai.recent_noise_or_move = true;
            this.vehicle.ai.recent_noise_or_move_time = this.owner.world.world_seconds;
            return true;
        }
        return false;
    }

    // ---------------------------------------------------------------------------
    handle_fire_coax(): boolean {
        // fire the coaxial weapon
        if (this.coaxial_weapon.ai.check_if_can_fire()) {
            this.coaxial_weapon.rotation_angle = this.calculate_accuracy(
                this.coaxial_weapon
            );
            this.coaxial_weapon.ai.fire();
            this.vehicle.ai.recent_noise_or_move = true;
            this.vehicle.ai.recent_noise_or_move_time = this.owner.world.world_seconds;
            return true;
        }
        return false;
    }

    // ---------------------------------------------------------------------------
    handle_penetration(projectile: any, side: any, pen_value: any, armor_value: any, result: any): [string, boolean, boolean] {
        // handle projectile penetration of turret armor.
        //
        // The crew in this turret are hit by the penetrator, or by the shell
        // burst if it is APHE or HE. Hardware damage is additional. A large
        // overmatch of shot can continue down into the hull. HE bursts here.
        // Returns (result, into_hull, burst_already).
        // The caller logs this hit before applying the hull follow-through.
        const thickness = this.turret_armor[side][0];
        const diameter = penetration_calculator.projectile_diameter(projectile);
        const overmatch = penetration_calculator.overmatch_ratio(pen_value, armor_value);
        const explosive = penetration_calculator.is_explosive(projectile);
        // HE bursts inside this turret, including an open mount. a remote mount
        // has no crew in the fragment path. APHE still needs a plate.
        const internal = this.remote_operated === false && (
            (
                thickness >= 1
                && penetration_calculator.is_internal_burst(projectile)
            )
            || explosive
        );
        const join = penetration_calculator.join_hit_result;

        const attempts = penetration_calculator.perforation_fragment_attempts(
            thickness, diameter, pen_value, armor_value
        );
        if (attempts > 0) {
            const count = this.handle_spalling_damage(projectile, attempts, true);
            result = join(result, "spall x" + count);
        }

        if (thickness < 1 && internal === false) {
            // no plate and no fuze. half the time the shot misses the crew entirely.
            if (this.remote_operated || this.vehicle === null) {
                result = join(result, "sailed through");
            } else if (random.randint(0, 1) === 0) {
                result = join(result, "sailed through");
            } else if (this.strike_turret_crew(projectile)) {
                result = join(result, "crew");
            } else {
                result = join(result, "crew missed");
            }
        } else if (internal) {
            const struck = this.strike_turret_crew(projectile);
            result = join(result, "internal burst");
            if (struck === false) {
                result = join(result, "crew missed");
            }
            if (penetration_calculator.is_internal_burst(projectile)) {
                world_builder.spawn_internal_burst_visual(
                    this.owner.world, projectile.world_coords
                );
            }
        } else if (this.remote_operated || this.vehicle === null) {
            // pass
        } else if (this.strike_turret_crew(projectile)) {
            result = join(result, "crew");
        } else {
            result = join(result, "crew missed");
        }

        if (diameter > 20 && this.primary_weapon) {
            this.primary_weapon.ai.damaged = true;
            if (
                this.primary_turret
                && this.vehicle !== null
                && this.vehicle.ai.is_transport === false
            ) {
                this.vehicle.ai.vehicle_disabled = true;
            }
            result = join(result, "primary weapon");
        }
        if (diameter > 20 && this.coaxial_weapon) {
            this.coaxial_weapon.ai.damaged = true;
            result = join(result, "coaxial weapon");
        }

        // a marginal perforation fouls the traverse. a gross overmatch punches a hole and moves on.
        if (overmatch < 2 && random.randint(0, 1) === 0) {
            this.turret_jammed = true;
            if (
                this.primary_turret
                && this.vehicle !== null
                && this.vehicle.ai.is_transport === false
            ) {
                this.vehicle.ai.vehicle_disabled = true;
            }
            result = join(result, "traverse jammed");
        }

        if (
            this.vehicle !== null
            && this.remote_operated === false
            && this.vehicle.ai.roll_ammo_detonation(
                projectile, this.vehicle.ai.ammo_rack.length > 0, internal
            )
        ) {
            result = join(result, "ammo rack");
        }

        const into_hull = (
            explosive === false
            && overmatch >= 2
            && this.vehicle !== null
            && random.randint(0, 1) === 0
        );
        if (into_hull) {
            result = join(result, "continued into hull");
        }

        if (result === "") {
            result = "penetration";
        }
        return [result, into_hull, internal];
    }

    // ---------------------------------------------------------------------------
    handle_non_penetration(
        projectile: any, side: any, pen_value: any, armor_value: any, spaced_effect: any, result: any
    ): string {
        // handle projectile that does not penetrate turret armor

        const thickness = this.turret_armor[side][0];
        const diameter = penetration_calculator.projectile_diameter(projectile);
        const explosive = penetration_calculator.is_explosive(projectile);
        const join = penetration_calculator.join_hit_result;
        // near the ballistic limit, thick plate can scab with the shot still outside
        if (
            pen_value >= armor_value * 0.9
            && spaced_effect !== "destabilized"
            && penetration_calculator.plate_throws_fragments(thickness, diameter)
        ) {
            const count = this.handle_spalling_damage(projectile);
            result = join(result, "spalling x" + count);
        } else if (this.vehicle !== null && explosive === false) {
            this.vehicle.ai.projectile_bounce(projectile);
        }
        if (explosive) {
            result = join(result, "surface burst");
        }

        return result;
    }

    // ---------------------------------------------------------------------------
    neutral_controls(): void {
        // drop traverse as soon as the key or gunner command is released
        this.rotation_change = 0;
    }

    // ---------------------------------------------------------------------------
    full_rotation(): boolean {
        return lists_equal(this.rotation_range, [-360, 360]);
    }

    // ---------------------------------------------------------------------------
    signed_remaining_to_aim(): number {
        // shortest signed hull-relative turn from the current traverse to aim_rotation
        if (this.aim_rotation === null) {
            return 0;
        }
        if (this.full_rotation()) {
            const span = (this.aim_rotation - this.turret_rotation) + 180;
            return ((span % 360) + 360) % 360 - 180;
        }
        return this.aim_rotation - this.turret_rotation;
    }

    // ---------------------------------------------------------------------------
    clamp_traverse_step(step: number): number {
        // keep a commanded step from crossing the stored aim angle
        if (this.aim_rotation === null) {
            return step;
        }
        const remaining = this.signed_remaining_to_aim();
        if (step > 0) {
            if (remaining <= 0) {
                return 0;
            }
            if (step > remaining) {
                return remaining;
            }
        } else if (step < 0) {
            if (remaining >= 0) {
                return 0;
            }
            if (step < remaining) {
                return remaining;
            }
        }
        return step;
    }

    // ---------------------------------------------------------------------------
    sync_to_vehicle(): void {
        // attach turret to current vehicle position/rotation.
        //
        // Called by ai_vehicle.update_child_position_rotation so hull and turret
        // share the same frame. Also used after turret yaw changes.
        if (this.vehicle === null) {
            return;
        }

        const new_angle = math_2d.get_normalized_angle(
            this.vehicle.rotation_angle + this.turret_rotation
        );
        this.owner.world_coords = math_2d.calculate_relative_position(
            this.vehicle.world_coords,
            this.vehicle.rotation_angle,
            this.position_offset,
        );
        // only rebuild sprite when facing actually changes (not every translate)
        if (this.owner.rotation_angle !== new_angle) {
            this.owner.reset_image = true;
        }
        this.owner.rotation_angle = new_angle;

        this.last_vehicle_position = copy(this.vehicle.world_coords);
        this.last_vehicle_rotation = this.vehicle.rotation_angle;
    }

    // ---------------------------------------------------------------------------
    update(): void {
        // update the turret state

        this.update_physics();

        this.neutral_controls();
    }

    // ---------------------------------------------------------------------------
    update_physics(): void {
        // update turret physics
        const time_passed = this.owner.world.time_passed_seconds;
        let relative_rotation_changed = false;

        if (this.rotation_change !== 0) {
            relative_rotation_changed = true;
            const step = this.clamp_traverse_step(
                this.rotation_change * this.rotation_speed * time_passed
            );
            this.turret_rotation += step;

            // Check if turret allows full 360-degree rotation
            if (this.full_rotation()) {
                // Normalize rotation to stay within [0, 360) for continuous rotation
                this.turret_rotation = math_2d.get_normalized_angle(
                    this.turret_rotation
                );
            } else {
                // Enforce restricted rotation range without resetting rotation_change
                if (this.turret_rotation < this.rotation_range[0]) {
                    this.turret_rotation = this.rotation_range[0];
                } else if (this.turret_rotation > this.rotation_range[1]) {
                    this.turret_rotation = this.rotation_range[1];
                }
            }
        }

        if (this.vehicle === null) {
            return;
        }

        // vehicle movement is normally applied via update_child_position_rotation.
        // keep a fallback if this turret updates before the vehicle this frame,
        // or if something moved the hull without going through update_child.
        const vehicle_moved = (
            !lists_equal(this.last_vehicle_position, this.vehicle.world_coords)
            || this.last_vehicle_rotation !== this.vehicle.rotation_angle
        );

        if (relative_rotation_changed || vehicle_moved) {
            this.sync_to_vehicle();
            // crew seats relative to this turret need a refresh after yaw
            if (relative_rotation_changed) {
                this.vehicle.ai.update_child_position_rotation();
            }
        }
    }
}
