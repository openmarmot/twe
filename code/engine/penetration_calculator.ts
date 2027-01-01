/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : various penetration "calculations"
 *
 * see tools/armor_thickness.ts for a simple tool to help visualize the effects of armor and armor slope
 *
 * remember for armor
 * 0 - vertical. no slope. no advantage to effective armor
 * 90 - full slope. (impossible)
 * the closer to 90 the more effective armor you get as the shell has
 * to travel through more armor place to pierce through
 */

import * as random from "../ts_compat/random.js";
import * as math from "../ts_compat/math.js";
import * as log from "./log.js";
import { py_int, py_floordiv, py_round, PyError } from "../ts_compat/python_semantics.js";
import { select_projectile_rows } from "../data/sqlite_data.js";
import * as wall_materials from "./wall_materials.js";

// velocity is in feet per second
// note velocity doesn't make sense here - it should be per weapon per projectile type

export let loaded = false;

// dictionary of ammo types
// {name:{projectile_material,case_material,grain_weight,velocity,contact_effect,shrapnel_count,explosion_radius,he_filler_grams,fragment_range},}
export let projectile_data: Record<string, any> = {};

// the max distance in the penetration data
export const max_distance = 5000;

function py_list(value: any): string {
    if (Array.isArray(value)) {
        return "[" + value.join(", ") + "]";
    }
    return String(value);
}

function column(row: any, key: string): any {
    // Python raises KeyError. A missing distance column must fail the same way,
    // not become NaN. Callers must not ask for a step past the last column.
    if (row == null || !Object.prototype.hasOwnProperty.call(row, key)) {
        throw new PyError("KeyError", key);
    }
    return row[key];
}

export function evaluate_spaced_armor(projectile_type: string, max_penetration: number, spaced_armor_thickness: number): [number, string] {
    // Evaluate effect of spaced armor on a projectile
    if (spaced_armor_thickness <= 0) {
        return [max_penetration, ""];
    }

    const diameter = projectile_data[projectile_type]["diameter"];

    let tumble_chance: number;
    if (diameter < 20) {
        tumble_chance = Math.min(95, 70 + (spaced_armor_thickness * 5));
    } else if (diameter < 75) {
        tumble_chance = Math.max(0, 50 - py_int(diameter * 1.5));
    } else {
        tumble_chance = 0;
    }

    if (random.randint(1, 100) <= tumble_chance) {
        const reduction = random.uniform(0.60, 0.70);
        const adjusted_penetration = max_penetration * (1 - reduction);
        return [adjusted_penetration, "destabilized"];
    } else {
        if (diameter >= 75 && spaced_armor_thickness < 10) {
            return [max_penetration, ""];
        }
        return [max_penetration, "defeated"];
    }
}

export function projectile_diameter(projectile: any): number {
    // projectile diameter in mm
    return projectile_data[projectile.ai.projectile_type]["diameter"];
}

export function is_internal_burst(projectile: any): boolean {
    // True for APHE that bursts only after it has defeated the plate
    const effect = projectile_data[projectile.ai.projectile_type]["contact_effect"];
    return effect === "internal_burst";
}

export function is_explosive(projectile: any): boolean {
    // True for HE. The plate is tested, then the shell bursts once.
    const effect = projectile_data[projectile.ai.projectile_type]["contact_effect"];
    return effect === "explosion";
}

export function bursts_on_contact(projectile_type: string): boolean {
    // True when the round detonates on the surface instead of being handed over as shot.
    const effect = projectile_data[projectile_type]["contact_effect"];
    if (effect === "none" || effect === "internal_burst") {
        return false;
    }
    return true;
}

export function plate_throws_fragments(thickness_mm: number, diameter_mm: number): boolean {
    // raw plate thickness, not the sloped path.
    if (thickness_mm < 1 || diameter_mm <= 0) {
        return false;
    }
    return thickness_mm >= (0.5 * diameter_mm);
}

export function overmatch_ratio(pen_value: number, armor_value: number): number {
    // penetration divided by effective armor. a missing plate is a gross overmatch.
    if (armor_value <= 0) {
        return 999;
    }
    return pen_value / armor_value;
}

export function perforation_fragment_attempts(thickness_mm: number, diameter_mm: number, pen_value: number, armor_value: number): number {
    // how many plate fragments a perforation throws. the caller keeps all of them.
    if (thickness_mm < 1) {
        return 0;
    }
    const overmatch = overmatch_ratio(pen_value, armor_value);
    // petalling. one light plug for a cannon round near the limit.
    if (thickness_mm < (0.5 * diameter_mm)) {
        if (diameter_mm >= 20 && overmatch < 1.3) {
            return 1;
        }
        return 0;
    }
    if (overmatch < 1.25) {
        return random.randint(2, 4);
    }
    if (overmatch < 2.0) {
        return random.randint(1, 3);
    }
    return 1;
}

export function join_hit_result(result: string, phrase: any): string {
    // append one effect to the hit-log result string
    if (phrase === null || phrase === "") {
        return result;
    }
    if (result === "") {
        return phrase;
    }
    return result + ", " + phrase;
}

export function calculate_penetration(projectile: any, distance: number, armor_type: any, armor: number[], side: string, relative_angle_in: number): [boolean, number, number, string] {
    // calculate penetration
    // Returns: (penetrated, pen_value, armor_value, spaced_effect)
    void armor_type;

    let relative_angle = relative_angle_in;

    // for slope 0 is vertical, whereas 90 is full horizontal armor
    // normalize distance to nearest 500

    if (distance < 0) {
        log.add_data("error", "penetration_calculator.calculate_penetration() error negative distance " + distance, true);
        distance = 0;
    }

    const armor_thickness = armor[0];
    const armor_slope = armor[1];
    const spaced_armor = armor[2];

    // get penetration value for projectile at range
    let max_penetration = 0;
    const row = projectile_data[projectile.ai.projectile_type];
    if (distance >= max_distance) {
        // The last table column is max_distance. Exactly 5000 m is that column.
        // A shot past it uses the same column; only the excess is logged.
        if (distance > max_distance) {
            // not sure how this is happening yet..
            log.add_data("Error", "penetration_calculator.calculate_penetration " + projectile.ai.projectile_type + " excess range: " + distance + " armor: " + py_list(armor) + " flightTime:" + projectile.ai.flightTime + " maxTime:" + projectile.ai.maxTime, true);
        }
        max_penetration = column(row, String(max_distance));
    } else {
        // Calculate the lower and upper 500 increments. Never ask for a column
        // past the last one: at the top of the table the upper step is max_distance.
        const lower_distance = py_int(py_floordiv(distance, 500) * 500);
        let upper_distance = py_int(lower_distance + 500);
        if (upper_distance > max_distance) {
            upper_distance = max_distance;
        }
        const lower_penetration = column(row, String(lower_distance));
        if (upper_distance <= lower_distance) {
            max_penetration = lower_penetration;
        } else {
            // Use linear interpolation between lower and upper distance penetration values
            const upper_penetration = column(row, String(upper_distance));
            // Calculate interpolation factor across the real step, which is 500
            // except when the upper step was clamped to the last column.
            const t = (distance - lower_distance) / (upper_distance - lower_distance);
            // Linearly interpolate between lower and upper penetration values
            max_penetration = py_round(lower_penetration + t * (upper_penetration - lower_penetration), 2);
        }
    }

    // HE splinters keep the shared shrapnel row. Light 15-20 mm pieces
    // penetrate less than grenade fragments; 75-122 mm pieces penetrate more.
    // Grenades leave fragment_pen_scale unset, which is the old 1.0.
    if (projectile.ai.projectile_type === "shrapnel") {
        const scale = Number(projectile.ai.fragment_pen_scale);
        if (scale > 0 && scale !== 1) {
            max_penetration = max_penetration * scale;
        }
    }

    // A round that already punched a wall keeps only residual penetration.
    if (typeof projectile.ai.penetration_remaining === "number") {
        if (projectile.ai.penetration_remaining < max_penetration) {
            max_penetration = projectile.ai.penetration_remaining;
        }
    }

    // evaluate spaced armor effects (tumbling/destabilization)
    const spaced = evaluate_spaced_armor(
        projectile.ai.projectile_type, max_penetration, spaced_armor);
    const effective_penetration = spaced[0];
    const spaced_effect = spaced[1];

    // Compute horizontal obliquity
    const centers: Record<string, number> = {
        "rear": 0,
        "right": 90,
        "front": 180,
        "left": 270,
        "top": 0,
        "bottom": 0
    };
    // Handle wrap-around for rear
    if (side === "rear" && relative_angle > 180) {
        relative_angle -= 360;
    }
    const phi_h = Math.abs(relative_angle - centers[side]);
    // clamp so high-obliquity side clips (near-parallel to plate) stay finite;
    // ~85 deg is already effectively a ricochet-class impact
    const cos_phi_h = Math.max(math.cos(math.radians(Math.min(phi_h, 85))), 0.087);

    // calculate effective thickness, including both the vertical angle of the armor and
    // the horizontal angle relative to the projectile
    // if destabilized, spaced armor already reduced penetration so don't add thickness
    let effective_thickness: number;
    if (spaced_effect === "destabilized") {
        effective_thickness = armor_thickness / (math.cos(math.radians(armor_slope)) * cos_phi_h);
    } else {
        effective_thickness = (armor_thickness / (math.cos(math.radians(armor_slope)) * cos_phi_h)) + spaced_armor;
    }

    if (effective_penetration > effective_thickness) {
        return [true, effective_penetration, effective_thickness, spaced_effect];
    } else {
        return [false, effective_penetration, effective_thickness, spaced_effect];
    }
}

export function projectile_penetration_at_distance(projectile: any, distance: number): number {
    // Same range table as vehicle armor. Distance columns are game units
    // (1000 units = 500 m). HEAT jets use their own high table value.
    const row = projectile_data[projectile.ai.projectile_type];
    if (row == null) {
        return 0;
    }
    if (distance < 0) {
        distance = 0;
    }
    let max_penetration = 0;
    if (distance >= max_distance) {
        max_penetration = column(row, String(max_distance));
    } else {
        const lower_distance = py_int(py_floordiv(distance, 500) * 500);
        let upper_distance = py_int(lower_distance + 500);
        if (upper_distance > max_distance) {
            upper_distance = max_distance;
        }
        const lower_penetration = column(row, String(lower_distance));
        if (upper_distance <= lower_distance) {
            max_penetration = lower_penetration;
        } else {
            const upper_penetration = column(row, String(upper_distance));
            const t = (distance - lower_distance) / (upper_distance - lower_distance);
            max_penetration = py_round(lower_penetration + t * (upper_penetration - lower_penetration), 2);
        }
    }
    if (projectile.ai.projectile_type === "shrapnel") {
        const scale = Number(projectile.ai.fragment_pen_scale);
        if (scale > 0 && scale !== 1) {
            max_penetration = max_penetration * scale;
        }
    }
    if (typeof projectile.ai.penetration_remaining === "number") {
        if (projectile.ai.penetration_remaining < max_penetration) {
            max_penetration = projectile.ai.penetration_remaining;
        }
    }
    return max_penetration;
}

export function ensure_projectile_penetration(projectile: any): number {
    if (typeof projectile.ai.penetration_remaining === "number") {
        return projectile.ai.penetration_remaining;
    }
    let distance = 0;
    if (projectile.ai.starting_coords !== null && projectile.world_coords !== null) {
        const dx = projectile.world_coords[0] - projectile.ai.starting_coords[0];
        const dy = projectile.world_coords[1] - projectile.ai.starting_coords[1];
        distance = Math.sqrt(dx * dx + dy * dy);
    }
    const pen = projectile_penetration_at_distance(projectile, distance);
    projectile.ai.penetration_remaining = pen;
    projectile.ai.penetration_start = pen;
    if (typeof projectile.ai.damage_scale !== "number") {
        projectile.ai.damage_scale = 1;
    }
    return pen;
}

export function round_class(projectile: any): wall_materials.RoundClass {
    // HEAT jets and warheads use the shaped-charge column. Rifle and MG
    // rounds up to 20 mm use SA. Everything larger uses AP, including HE.
    const projectile_type = String(projectile.ai.projectile_type || "");
    const row = projectile_data[projectile_type];
    const contact = row ? String(row["contact_effect"] || "") : "";
    if (
        projectile_type.indexOf("HEAT") !== -1
        || contact.indexOf("HEAT") !== -1
    ) {
        return "HEAT";
    }
    const diameter = row ? Number(row["diameter"]) || 0 : 0;
    if (diameter > 0 && diameter <= 20) {
        return "SA";
    }
    return "AP";
}

export function check_wall_penetration(projectile: any, wall: any): [boolean, number, number] {
    // Compare residual projectile penetration with wall armor-equivalent.
    // Returns (penetrated, pen_value, armor_value).
    const pen_value = ensure_projectile_penetration(projectile);
    const armor_eq = wall_materials.wall_armor_equivalent(
        wall.wall_material,
        wall.wall_thickness_cm,
        round_class(projectile),
    );
    const armor_value = wall_materials.wall_spread_armor(armor_eq);
    if (pen_value > armor_value) {
        return [true, pen_value, armor_value];
    }
    return [false, pen_value, armor_value];
}

export function apply_wall_residual(projectile: any, pen_value: number, armor_value: number): void {
    // Rounds that pass keep reduced penetration, damage, and speed.
    let remaining = pen_value - armor_value;
    if (remaining < 0) {
        remaining = 0;
    }
    projectile.ai.penetration_remaining = remaining;
    const start = Number(projectile.ai.penetration_start) || pen_value;
    if (start > 0) {
        projectile.ai.damage_scale = Math.max(0.15, remaining / start);
    } else {
        projectile.ai.damage_scale = 0.15;
    }
    const speed = Number(projectile.ai.speed) || 0;
    if (speed > 0) {
        projectile.ai.speed = speed * Math.max(0.55, projectile.ai.damage_scale);
    }
}

export function check_passthrough(projectile: any, target: any): boolean {
    // returns bool as to whether or not a projectile passed through a human
    if (target.is_human) {
        return get_human_passthrough(projectile, target);
    }
    return false;
}

export function get_human_passthrough(PROJECTILE: any, TARGET: any): boolean {
    void TARGET;
    const proj_material = projectile_data[PROJECTILE.ai.projectile_type]["projectile_material"];
    let passthrough = false;
    if (proj_material === "mild_steel") {
        if (random.randint(1, 100) < 50) {
            passthrough = true;
        }
    } else if (proj_material === "hard_steel") {
        if (random.randint(1, 100) < 80) {
            passthrough = true;
        }
    } else if (proj_material === "tungsten") {
        if (random.randint(1, 100) < 90) {
            passthrough = true;
        }
    } else {
        // everything else - mostly lead
        if (random.randint(1, 100) < 20) {
            passthrough = true;
        }
    }
    return passthrough;
}

export function load_projectile_data(): void {
    if (loaded == false) {
        const rows = select_projectile_rows();

        projectile_data = {};
        // Convert rows to dictionary, excluding the 'id' field (already dropped)
        for (const row of rows) {
            const row_dict: Record<string, any> = {};
            for (const key of Object.keys(row)) {
                if (key !== "id") {
                    row_dict[key] = row[key];
                }
            }
            const key = row_dict["name"];
            delete row_dict["name"];
            projectile_data[key] = row_dict;
        }

        console.log("Projectile data load complete");
        loaded = true;
    } else {
        console.log("Error : Projectile data is already loaded");
    }
}

// init
load_projectile_data();
