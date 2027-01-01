/**
 * Swept projectile and throwable collision against buildings, earthworks,
 * humans, and vehicles.
 *
 * repo : https://github.com/openmarmot/twe
 */

import { copy } from "../ts_compat/copy.js";
import * as random from "../ts_compat/random.js";
import * as math_2d from "./math_2d.js";
import * as penetration_calculator from "./penetration_calculator.js";
import * as wall_materials from "./wall_materials.js";
import * as world_builder from "./world_builder.js";

function coords_in_square(square: any, coords: number[]): boolean {
    return (
        coords[0] >= square.top_left[0]
        && coords[0] < square.bottom_right[0]
        && coords[1] >= square.top_left[1]
        && coords[1] < square.bottom_right[1]
    );
}

export function union_collision_objects(
    world: any,
    coords_a: number[],
    coords_b: number[],
    mover: any = null,
): any[] {
    // Most shots stay inside one grid square. Use that square's list and
    // skip a second lookup. The square list already includes overhanging
    // buildings.
    const square = mover !== null ? mover.grid_square : null;
    if (
        square !== null
        && coords_in_square(square, coords_a)
        && coords_in_square(square, coords_b)
    ) {
        return square.get_projectile_collision_objects();
    }
    const list_a = world.grid_manager.get_projectile_collision_objects_at(coords_a);
    const list_b = world.grid_manager.get_projectile_collision_objects_at(coords_b);
    if (list_a === list_b) {
        return list_a;
    }
    const seen = new Set();
    const out: any[] = [];
    const lists = [list_a, list_b];
    for (let li = 0; li < lists.length; li++) {
        const list = lists[li];
        for (let i = 0; i < list.length; i++) {
            const obj = list[i];
            if (seen.has(obj)) {
                continue;
            }
            seen.add(obj);
            out.push(obj);
        }
    }
    return out;
}

function lerp_coords(p1: number[], p2: number[], t: number): number[] {
    return [
        p1[0] + (p2[0] - p1[0]) * t,
        p1[1] + (p2[1] - p1[1]) * t,
    ];
}

function projectile_removed(world: any, projectile: any): boolean {
    return world.remove_queue.indexOf(projectile) !== -1;
}

function burst_past_wall_exit(projectile: any, wall: any, hit_coords: number[]): void {
    // Walk forward until the shot has left the wall circles, then a short
    // step farther so fragments spawn on the exit side of thick walls.
    let pos = copy(hit_coords);
    const heading = projectile.heading;
    for (let i = 0; i < 160; i++) {
        pos = math_2d.moveAlongVector(3, pos, heading, 1);
        if (!math_2d.check_collision_bounding_circles(pos, wall)) {
            projectile.world_coords = math_2d.moveAlongVector(4, pos, heading, 1);
            return;
        }
    }
    projectile.world_coords = pos;
}

function prone_blocks_hit(mover: any, soldier: any): boolean {
    // One prone roll per bullet per soldier. A miss ignores that soldier
    // for the rest of the flight so later frames cannot reroll.
    if (mover.ai.prone_checked == null) {
        mover.ai.prone_checked = [];
    }
    const checked = mover.ai.prone_checked;
    if (checked.indexOf(soldier) !== -1) {
        return mover.ai.ignore_list.indexOf(soldier) !== -1;
    }
    checked.push(soldier);
    if (random.randint(0, 3) !== 0) {
        if (mover.ai.ignore_list.indexOf(soldier) === -1) {
            mover.ai.ignore_list.push(soldier);
        }
        return true;
    }
    return false;
}

export function resolve_wall_hit(projectile: any, wall: any, hit_coords: number[]): boolean {
    // Returns true if the projectile continues after this wall.
    projectile.world_coords = copy(hit_coords);
    wall.ai.handle_event("collision", projectile);

    const diameter = penetration_calculator.projectile_diameter(projectile);
    const explosive = penetration_calculator.is_explosive(projectile);
    const internal = penetration_calculator.is_internal_burst(projectile);

    if (
        penetration_calculator.bursts_on_contact(projectile.ai.projectile_type)
        && explosive === false
    ) {
        // HEAT warheads burst on the wall and spawn a jet that then
        // uses its own penetration value against the same wall.
        projectile.ai.contact_effect();
        return false;
    }

    if (explosive) {
        if (wall_materials.large_he_can_breach(diameter, wall)) {
            burst_past_wall_exit(projectile, wall, hit_coords);
        }
        projectile.ai.contact_effect();
        return false;
    }

    const result = penetration_calculator.check_wall_penetration(projectile, wall);
    const penetrated = result[0];
    const pen_value = result[1];
    const armor_value = result[2];

    if (!penetrated) {
        // Building collision already spawned the dirt puff.
        projectile.world.remove_queue.push(projectile);
        return false;
    }

    penetration_calculator.apply_wall_residual(projectile, pen_value, armor_value);
    if (internal) {
        burst_past_wall_exit(projectile, wall, hit_coords);
        const row = penetration_calculator.projectile_data[projectile.ai.projectile_type];
        projectile.world.create_explosion(
            projectile.world_coords,
            Number(row["explosion_radius"]) || 40,
            Number(row["shrapnel_count"]) || 8,
            projectile.ai.shooter,
            projectile.ai.weapon,
            0.5,
            1,
            null,
            null,
            0,
            penetration_calculator.projectile_diameter(projectile),
            Number(row["he_filler_grams"]) || 40,
        );
        projectile.world.remove_queue.push(projectile);
        return false;
    }
    return true;
}

export function resolve_swept_projectile(
    projectile: any,
    p1: number[],
    p2: number[],
): void {
    const world = projectile.world;
    const objects = union_collision_objects(world, p1, p2, projectile);
    const hits = math_2d.collect_swept_hits(
        p1, p2, objects, projectile.ai.ignore_list, projectile
    );

    const inside_wall = projectile.ai.inside_wall;
    let start_still_in_wall = false;
    if (inside_wall !== null) {
        start_still_in_wall = math_2d.check_collision_bounding_circles(p1, inside_wall);
        if (!start_still_in_wall) {
            projectile.ai.inside_wall = null;
        }
    }

    if (hits.length === 0) {
        if (!projectile_removed(world, projectile)) {
            projectile.world_coords = p2;
        }
        return;
    }

    for (let i = 0; i < hits.length; i++) {
        if (projectile_removed(world, projectile)) {
            return;
        }
        const hit = hits[i];
        const obj = hit.object;
        // Already tested this wall on the previous step. A later crossing
        // of the same building (the exit wall) still counts.
        if (start_still_in_wall && obj === inside_wall && hit.t < 0.02) {
            continue;
        }
        const hit_coords = lerp_coords(p1, p2, hit.t);

        if (hit.wall || wall_materials.object_has_wall(obj)) {
            const continues = resolve_wall_hit(projectile, obj, hit_coords);
            if (!continues) {
                return;
            }
            projectile.ai.inside_wall = obj;
            continue;
        }

        let collide_obj = obj;
        if (collide_obj.is_human) {
            if (collide_obj.ai.in_vehicle()) {
                collide_obj = collide_obj.ai.memory["task_vehicle_crew"][
                    "vehicle_role"
                ].vehicle;
            } else if (collide_obj.ai.prone) {
                if (prone_blocks_hit(projectile, collide_obj)) {
                    continue;
                }
            }
        }

        if (projectile.ai.weapon && projectile.ai.weapon.is_gun) {
            projectile.ai.weapon.ai.rounds_hit += 1;
        }

        const explosive_armor = (
            collide_obj.is_vehicle
            && penetration_calculator.is_explosive(projectile)
        );
        if (
            penetration_calculator.bursts_on_contact(projectile.ai.projectile_type)
            && explosive_armor === false
        ) {
            projectile.world_coords = copy(hit_coords);
            projectile.ai.contact_effect();
            return;
        }

        const hit_vehicle = collide_obj.is_vehicle;
        const unoccupied = hit_vehicle && !collide_obj.ai.check_if_vehicle_is_occupied();
        if (unoccupied && random.randint(0, 1) === 0) {
            projectile.ai.ignore_list.push(collide_obj);
            continue;
        }

        projectile.world_coords = copy(hit_coords);
        const heading_x = projectile.heading[0];
        const heading_y = projectile.heading[1];
        const rotation_before = projectile.rotation_angle;
        collide_obj.ai.handle_event("collision", projectile);
        if (hit_vehicle) {
            if (projectile_removed(world, projectile)) {
                return;
            }
            // A ricochet changes heading. Stop this sweep so the next
            // update travels along the deflected path.
            if (
                projectile.rotation_angle !== rotation_before
                || projectile.heading[0] !== heading_x
                || projectile.heading[1] !== heading_y
            ) {
                return;
            }
            continue;
        }
        if (penetration_calculator.check_passthrough(projectile, collide_obj)) {
            projectile.ai.ignore_list.push(collide_obj);
        } else {
            world.remove_queue.push(projectile);
            return;
        }
    }

    if (!projectile_removed(world, projectile)) {
        projectile.world_coords = copy(p2);
    }
}

export function first_swept_hit(
    mover: any,
    p1: number[],
    p2: number[],
    ignore_list: any[],
): any {
    const objects = union_collision_objects(mover.world, p1, p2, mover);
    const hits = math_2d.collect_swept_hits(p1, p2, objects, ignore_list, mover);
    for (let i = 0; i < hits.length; i++) {
        const hit = hits[i];
        let obj = hit.object;
        if (obj.is_human) {
            if (obj.ai.in_vehicle()) {
                obj = obj.ai.memory["task_vehicle_crew"]["vehicle_role"].vehicle;
            } else if (obj.ai.prone) {
                if (prone_blocks_hit(mover, obj)) {
                    continue;
                }
            }
        }
        return {
            "object": obj,
            "coords": lerp_coords(p1, p2, hit.t),
            "wall": hit.wall || wall_materials.object_has_wall(obj),
        };
    }
    return null;
}
