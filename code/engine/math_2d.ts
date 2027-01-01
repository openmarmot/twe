/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 *
 * static module consisting of math functions.
 *
 * this started out as just 2d graphics math but it grew to have other functions.
 *
 * I'm pretty sure something is fundamentally wrong with my math in this game
 * some of these functions are the opposite of what they should be
 * lets just pretend this is all sane. super sane
 *
 * # ref
 * # notes on som differenct collisiong algos
 * # https://www.h3xed.com/programming/bounding-box-vs-bounding-circle-collision-detection-performance-as3#:~:text=%2F%2F%20Collision!,-%7D&text=The%20above%20run%20took%20164,the%20nature%20of%20your%20game.
 * # more notes - similar
 * # https://developer.mozilla.org/en-US/docs/Games/Techniques/2D_collision_detection
 */

import * as math from "../ts_compat/math.js";
import * as random from "../ts_compat/random.js";
import { copy } from "../ts_compat/copy.js";
import { py_round, py_mod, py_floordiv, py_bool, PyError } from "../ts_compat/python_semantics.js";

// constants (should be all caps as per pep8)
// velocity of gravity in meters/second
export const GRAVITY = -9.8;

const _HEADING_CACHE_MAX = 2000;
const _heading_cache = new Map<number, [number, number]>();

export function calculate_acceleration(force: number, rolling_resistance: number, drag_coefficient: number, air_density: number, frontal_area: number, mass: number, velocity: number, g: number = 9.81): number {
    // Calculate acceleration based on net force, including velocity-dependent drag.
    // force: engine force in Newtons
    // rolling_resistance: dimensionless coefficient (e.g., 0.015 for road)
    // drag_coefficient: dimensionless (e.g., 0.8 for jeep)
    // air_density: kg/m³ (e.g., 1.225)
    // frontal_area: m²
    // mass: kg (formerly misnamed 'weight')
    // velocity: current speed in m/s (absolute value for drag)
    // g: gravity in m/s², default 9.81

    // Calculate rolling resistance force (assuming flat ground; normal force = m*g)
    const rolling_force = rolling_resistance * mass * g;

    // Calculate aerodynamic drag force (increases with v²)
    const drag_force = 0.5 * drag_coefficient * air_density * frontal_area * (velocity ** 2);

    // Net force forward
    const net_force = force - rolling_force - drag_force;

    // Acceleration = net_force / mass (can be negative if drag + rolling > force)
    let acceleration = net_force / mass;

    // Adjustment to game units (tune this if speeds/accelerations feel off)
    const adjustment = 1; // e.g., if game uses larger units, increase
    acceleration *= adjustment;

    const results = {
        'force': force,
        'rolling_resistance': rolling_resistance,
        'drag_coefficient': drag_coefficient,
        'air_density': air_density,
        'frontal_area': frontal_area,
        'mass': mass,
        'velocity': velocity,
        'gravity': g,
        'acceleration': acceleration
    };
    void results;
    return acceleration;
}

export function get_collision_half_extents(wo: any): [number, number] {
    // estimate local half-length (x) and half-width (y) from collision geometry
    // empty list is false in Python, so an empty bounding_circles falls through
    if (py_bool(wo.bounding_circles)) {
        let max_x = 0.0;
        let max_y = 0.0;
        for (const circle of wo.bounding_circles) {
            const offset = circle[0];
            const radius = circle[1];
            max_x = Math.max(max_x, Math.abs(offset[0]) + radius);
            max_y = Math.max(max_y, Math.abs(offset[1]) + radius);
        }
        return [Math.max(max_x, 1.0), Math.max(max_y, 1.0)];
    }
    const r = Math.max(Number(wo.collision_radius), 1.0);
    return [r, r];
}

export function _aabb_entry_side(lx: number, ly: number, dx: number, dy: number, hx: number, hy: number): string | null {
    // which AABB face a ray entered, given a hit point (possibly inside).
    //
    // local +x = rear, -x = front, +y = right, -y = left
    // (dx, dy) is projectile flight direction in local space

    // walk backward from hit along reverse flight path to find entry face
    const bx = -dx;
    const by = -dy;
    let best_t: number | null = null;
    let best_side: string | null = null;
    const epsilon = 1e-9;

    if (Math.abs(bx) > epsilon) {
        let t = (hx - lx) / bx;
        if (t >= 0) {
            const y_at = ly + t * by;
            if (Math.abs(y_at) <= hy + epsilon) {
                if (best_t === null || t < best_t) {
                    best_t = t;
                    best_side = "rear";
                }
            }
        }
        t = (-hx - lx) / bx;
        if (t >= 0) {
            const y_at = ly + t * by;
            if (Math.abs(y_at) <= hy + epsilon) {
                if (best_t === null || t < best_t) {
                    best_t = t;
                    best_side = "front";
                }
            }
        }
    }

    if (Math.abs(by) > epsilon) {
        let t = (hy - ly) / by;
        if (t >= 0) {
            const x_at = lx + t * bx;
            if (Math.abs(x_at) <= hx + epsilon) {
                if (best_t === null || t < best_t) {
                    best_t = t;
                    best_side = "right";
                }
            }
        }
        t = (-hy - ly) / by;
        if (t >= 0) {
            const x_at = lx + t * bx;
            if (Math.abs(x_at) <= hx + epsilon) {
                if (best_t === null || t < best_t) {
                    best_t = t;
                    best_side = "left";
                }
            }
        }
    }

    return best_side;
}

export function calculate_hit_side_with_local(
    vehicle_angle: number,
    projectile_angle: number,
    vehicle_coords: number[],
    hit_coords: number[],
    half_length: number,
    half_width: number,
): [string, number, number, number, number, number] {
    // hit side plus the vehicle-local impact point and flight direction.
    // turret ray tests reuse these so the collision path does not redo the trig.
    // rotation matches get_vector_rotation (x/y swapped vs a standard matrix).

    const relative_angle = py_mod(projectile_angle - vehicle_angle, 360);
    const angle_rad = math.radians(vehicle_angle);
    const cos_a = math.cos(angle_rad);
    const sin_a = math.sin(angle_rad);

    const wx = hit_coords[0] - vehicle_coords[0];
    const wy = hit_coords[1] - vehicle_coords[1];
    const lx = wx * sin_a + wy * cos_a;
    const ly = wx * cos_a - wy * sin_a;

    const world_dir = _heading_from_rotation_cached(projectile_angle);
    const dx = world_dir[0] * sin_a + world_dir[1] * cos_a;
    const dy = world_dir[0] * cos_a - world_dir[1] * sin_a;

    let side = _aabb_entry_side(lx, ly, dx, dy, half_length, half_width);
    if (side === null) {
        // hit outside estimated AABB (common with circle colliders) —
        // pick the nearest face by normalized local position
        const nx = Math.abs(lx) / half_length;
        const ny = Math.abs(ly) / half_width;
        if (nx >= ny) {
            side = lx >= 0 ? "rear" : "front";
        } else {
            side = ly >= 0 ? "right" : "left";
        }
    }
    return [side, relative_angle, lx, ly, dx, dy];
}

export function calculate_hit_side(
    vehicle_angle: number,
    projectile_angle: number,
    vehicle_coords: number[] | null = null,
    hit_coords: number[] | null = null,
    half_length: number | null = null,
    half_width: number | null = null,
): [string, number] {
    // determine what side of a vehicle is hit
    //
    // When hit_coords + extents are provided, uses impact position in vehicle-local
    // space (ray vs AABB) so a frontal shot that clips a protruding side is
    // classified as a side hit. Without hit geometry, falls back to approach angle.

    const relative_angle = py_mod(projectile_angle - vehicle_angle, 360);

    if (
        vehicle_coords != null
        && hit_coords != null
        && half_length != null
        && half_width != null
        && half_length > 0
        && half_width > 0
    ) {
        const hit = calculate_hit_side_with_local(
            vehicle_angle,
            projectile_angle,
            vehicle_coords,
            hit_coords,
            half_length,
            half_width,
        );
        return [hit[0], hit[1]];
    }

    // approach-angle fallback (AI threat checks aiming at vehicle center)
    let side: string;
    if ((0 <= relative_angle && relative_angle < 45) || (315 <= relative_angle && relative_angle < 360)) {
        side = "rear";
    } else if (45 <= relative_angle && relative_angle < 135) {
        side = "right";
    } else if (135 <= relative_angle && relative_angle < 225) {
        side = "front";
    } else { // 225 <= relative_angle < 315
        side = "left";
    }

    return [side, relative_angle];
}

export function calculate_offset_coords_and_rotation(base_coords: number[], base_rotation: number, offset_obj_coords: number[], offset_obj_rotation: number): [number[], number] {
    // for when you have two objects, and want to get the coords and rotation of one relative to the other

    // 1. calculate offset without taking into account the base rotation
    const rotation_affected_offset = [offset_obj_coords[0] - base_coords[0], offset_obj_coords[1] - base_coords[1]];

    // apply rotation to get the true offset at zero rotation
    const true_offset = get_vector_rotation(rotation_affected_offset, base_rotation);

    // get offset rotation
    const norm_base_rot = get_normalized_angle(base_rotation);
    const norm_offset_rot = get_normalized_angle(offset_obj_rotation);
    let true_offset_rot = norm_offset_rot - norm_base_rot;
    true_offset_rot = get_normalized_angle(true_offset_rot);

    return [true_offset, true_offset_rot];
}

export function calculate_relative_position(coords: number[], rotation: number, offset: number[]): number[] {
    // calculate a position based on a offset and a given coordinate and rotation
    const rotated_offset = get_vector_rotation(offset, rotation);
    const relative_position = get_vector_addition(coords, rotated_offset);
    return relative_position;
}

export function check_collision_bounding_circles(collision_coord: number[], collision_object: any): boolean {
    const circles = collision_object.world_wall_circles;
    if (circles == null) {
        return false;
    }
    for (let i = 0; i < circles.length; i++) {
        const circle = circles[i];
        const dx = collision_coord[0] - circle[0];
        const dy = collision_coord[1] - circle[1];
        if ((dx * dx + dy * dy) < (circle[2] * circle[2])) {
            return true;
        }
    }
    return false;
}

export function checkCollisionCircleOneResult(wo: any, collision_list: any[], ignore_list: any[]): any {
    // wo - (worldobject)the object possibly doing the colliding
    // collision_list - (list[worldobject] a list of all possible objects that
    // list of objects to ignore (should include wo)

    // returns the nearest hit, not the first object in list order

    let best = null;
    let best_distance = Infinity;
    for (const b of collision_list) {
        if (b.is_vehicle) {
            // no collision on disabled vehicles
            if (b.ai.vehicle_disabled) {
                continue;
            }
        }
        if (wo !== b && ignore_list.indexOf(b) === -1) {
            const distance = get_distance(wo.world_coords, b.world_coords);
            if (distance < (wo.collision_radius + b.collision_radius)) {
                let hit = false;
                if (py_bool(b.bounding_circles)) {
                    hit = check_collision_bounding_circles(wo.world_coords, b);
                } else {
                    hit = true;
                }
                if (hit && distance < best_distance) {
                    best = b;
                    best_distance = distance;
                }
            }
        }
    }

    return best;
}

export function checkCollisionCircleCoordsAllResults(world_coords: number[], collision_range: number, collision_list: any[], ignore_list: any[]): any[] {
    // modified collision checkt that uses a world_coords instead of an object
    // collision_range replaces wo.collision_radius

    const collided: any[] = [];
    for (const b of collision_list) {
        const distance = get_distance(world_coords, b.world_coords);

        if (distance < (collision_range + b.collision_radius)) {
            if (ignore_list.indexOf(b) === -1) {
                collided.push(b);
            }
        }
    }

    return collided;
}

export function get_distance(coords1: number[], coords2: number[]): number {
    // get the distance between two sets of coordinates
    const x = coords1[0] - coords2[0];
    const y = coords1[1] - coords2[1];
    const distance = math.sqrt(x * x + y * y);
    // rounding the distance is slow and not needed
    return distance;
}

export function ray_circle_entry_t(
    ox: number,
    oy: number,
    dx: number,
    dy: number,
    cx: number,
    cy: number,
    radius: number,
): number {
    // first t >= 0 where ray (ox, oy) + t * (dx, dy) meets the circle.
    // returns Infinity on a miss. the hit test itself uses d^2 <= r^2.
    // sqrt is only used to recover entry t so overlapping turrets can be ordered.

    if (radius <= 0) {
        return Infinity;
    }

    const fx = ox - cx;
    const fy = oy - cy;
    const radius_sq = radius * radius;
    const origin_dist_sq = fx * fx + fy * fy;
    if (origin_dist_sq <= radius_sq) {
        return 0;
    }

    const a = dx * dx + dy * dy;
    if (a < 1e-12) {
        return Infinity;
    }

    // closest approach of the infinite line, then reject if that point is
    // behind the origin or farther than the radius
    const fd = fx * dx + fy * dy;
    if (fd >= 0) {
        return Infinity;
    }
    const t_closest = -fd / a;
    const closest_x = fx + t_closest * dx;
    const closest_y = fy + t_closest * dy;
    if ((closest_x * closest_x + closest_y * closest_y) > radius_sq) {
        return Infinity;
    }

    const disc = fd * fd - a * (origin_dist_sq - radius_sq);
    if (disc < 0) {
        return Infinity;
    }
    const t = (-fd - math.sqrt(disc)) / a;
    if (t < 0) {
        return 0;
    }
    return t;
}

export function segment_intersects_circle(p1: number[], p2: number[], center: number[], radius: number): boolean {
    // True if line segment p1-p2 intersects or touches a circle.
    //
    // Used for building line-of-sight checks. Endpoints inside the circle
    // count as intersecting (wall between inside and outside).

    if (radius <= 0) {
        return false;
    }

    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const fx = p1[0] - center[0];
    const fy = p1[1] - center[1];
    const radius_sq = radius * radius;

    const a = dx * dx + dy * dy;
    if (a < 1e-12) {
        // segment is a point
        return (fx * fx + fy * fy) <= radius_sq;
    }

    // clamp projection of center onto segment to [0, 1]
    let t = -(fx * dx + fy * dy) / a;
    if (t < 0.0) {
        t = 0.0;
    } else if (t > 1.0) {
        t = 1.0;
    }

    const closest_x = p1[0] + t * dx - center[0];
    const closest_y = p1[1] + t * dy - center[1];
    return (closest_x * closest_x + closest_y * closest_y) <= radius_sq;
}

export function segment_intersects_circle_xy(
    p1: number[],
    p2: number[],
    cx: number,
    cy: number,
    radius: number,
): boolean {
    if (radius <= 0) {
        return false;
    }
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const fx = p1[0] - cx;
    const fy = p1[1] - cy;
    const radius_sq = radius * radius;
    const a = dx * dx + dy * dy;
    if (a < 1e-12) {
        return (fx * fx + fy * fy) <= radius_sq;
    }
    let t = -(fx * dx + fy * dy) / a;
    if (t < 0.0) {
        t = 0.0;
    } else if (t > 1.0) {
        t = 1.0;
    }
    const closest_x = p1[0] + t * dx - cx;
    const closest_y = p1[1] + t * dy - cy;
    return (closest_x * closest_x + closest_y * closest_y) <= radius_sq;
}

export function segment_circle_interval_xy(
    p1: number[],
    p2: number[],
    cx: number,
    cy: number,
    radius: number,
): number[] | null {
    if (radius <= 0) {
        return null;
    }
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const fx = p1[0] - cx;
    const fy = p1[1] - cy;
    const radius_sq = radius * radius;
    const a = dx * dx + dy * dy;
    if (a < 1e-12) {
        if ((fx * fx + fy * fy) <= radius_sq) {
            return [0, 0];
        }
        return null;
    }
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - radius_sq;
    const disc = b * b - 4 * a * c;
    if (disc < 0) {
        return null;
    }
    const sqrt_disc = math.sqrt(disc);
    let t0 = (-b - sqrt_disc) / (2 * a);
    let t1 = (-b + sqrt_disc) / (2 * a);
    if (t1 < 0 || t0 > 1) {
        return null;
    }
    if (t0 < 0) {
        t0 = 0;
    }
    if (t1 > 1) {
        t1 = 1;
    }
    return [t0, t1];
}

export function segment_circle_interval(
    p1: number[],
    p2: number[],
    center: number[],
    radius: number,
): number[] | null {
    return segment_circle_interval_xy(p1, p2, center[0], center[1], radius);
}

const crossing_t0: number[] = [];
const crossing_t1: number[] = [];

function interval_order(a: number, b: number): number {
    return crossing_t0[a] - crossing_t0[b];
}

function segment_misses_building(p1: number[], p2: number[], building: any, footprint: number): boolean {
    return segment_intersects_circle_xy(
        p1, p2, building.world_coords[0], building.world_coords[1], footprint
    ) === false;
}

function merged_wall_crossings(p1: number[], p2: number[], building: any): number[][] {
    // Caller has already rejected segments that miss the footprint.
    crossing_t0.length = 0;
    crossing_t1.length = 0;
    if (building._has_wall_circles === true || py_bool(building.bounding_circles)) {
        const circles = building.world_wall_circles;
        if (circles == null) {
            return [];
        }
        const min_x = (p1[0] < p2[0] ? p1[0] : p2[0]);
        const max_x = (p1[0] > p2[0] ? p1[0] : p2[0]);
        const min_y = (p1[1] < p2[1] ? p1[1] : p2[1]);
        const max_y = (p1[1] > p2[1] ? p1[1] : p2[1]);
        const dx = p2[0] - p1[0];
        const dy = p2[1] - p1[1];
        const a = dx * dx + dy * dy;
        for (let i = 0; i < circles.length; i++) {
            const circle = circles[i];
            const radius = circle[2];
            if (
                radius <= 0
                || circle[0] + radius < min_x
                || circle[0] - radius > max_x
                || circle[1] + radius < min_y
                || circle[1] - radius > max_y
            ) {
                continue;
            }
            const fx = p1[0] - circle[0];
            const fy = p1[1] - circle[1];
            const radius_sq = radius * radius;
            if (a < 1e-12) {
                if ((fx * fx + fy * fy) <= radius_sq) {
                    crossing_t0.push(0);
                    crossing_t1.push(0);
                }
                continue;
            }
            const b = 2 * (fx * dx + fy * dy);
            const c = fx * fx + fy * fy - radius_sq;
            const disc = b * b - 4 * a * c;
            if (disc < 0) {
                continue;
            }
            const sqrt_disc = math.sqrt(disc);
            let t0 = (-b - sqrt_disc) / (2 * a);
            let t1 = (-b + sqrt_disc) / (2 * a);
            if (t1 < 0 || t0 > 1) {
                continue;
            }
            if (t0 < 0) {
                t0 = 0;
            }
            if (t1 > 1) {
                t1 = 1;
            }
            crossing_t0.push(t0);
            crossing_t1.push(t1);
        }
    } else {
        const hit = segment_circle_interval_xy(
            p1, p2, building.world_coords[0], building.world_coords[1], building.collision_radius
        );
        if (hit !== null) {
            crossing_t0.push(hit[0]);
            crossing_t1.push(hit[1]);
        }
    }
    const count = crossing_t0.length;
    if (count === 0) {
        return [];
    }
    const order: number[] = [];
    for (let i = 0; i < count; i++) {
        order.push(i);
    }
    order.sort(interval_order);
    const merged: number[][] = [];
    let current_start = crossing_t0[order[0]];
    let current_end = crossing_t1[order[0]];
    for (let i = 1; i < count; i++) {
        const idx = order[i];
        if (crossing_t0[idx] <= current_end + 1e-6) {
            if (crossing_t1[idx] > current_end) {
                current_end = crossing_t1[idx];
            }
        } else {
            merged.push([current_start, current_end]);
            current_start = crossing_t0[idx];
            current_end = crossing_t1[idx];
        }
    }
    merged.push([current_start, current_end]);
    return merged;
}

export function building_wall_crossings(p1: number[], p2: number[], building: any): number[][] {
    // Merged wall crossings along p1-p2. Overlapping wall circles of the
    // same wall become one interval, so entrance and exit stay separate.
    const footprint = building_footprint_radius(building);
    if (footprint <= 0 || segment_misses_building(p1, p2, building, footprint)) {
        return [];
    }
    return merged_wall_crossings(p1, p2, building);
}

export function object_segment_entry_t(p1: number[], p2: number[], obj: any): number {
    // First t in [0, 1] where the segment hits this object, or Infinity.
    if (obj == null) {
        return Infinity;
    }
    if (obj.is_building || obj.blocks_los || py_bool(obj.bounding_circles)) {
        const crossings = building_wall_crossings(p1, p2, obj);
        if (crossings.length === 0) {
            return Infinity;
        }
        return crossings[0][0];
    }
    const radius = Number(obj.collision_radius) || 0;
    const hit = segment_circle_interval(p1, p2, obj.world_coords, radius);
    if (hit === null) {
        return Infinity;
    }
    return hit[0];
}

function hit_order(a: any, b: any): number {
    return a.t - b.t;
}

export function collect_swept_hits(
    p1: number[],
    p2: number[],
    collision_list: any[],
    ignore_list: any[],
    mover: any,
): any[] {
    // Hits along the segment, nearest first. Buildings and earthworks
    // contribute one event per wall crossing so entrance and exit are
    // separate tests. Disabled vehicles stay invisible.
    const hits: any[] = [];
    const ignore = ignore_list.length > 4 ? new Set(ignore_list) : null;
    for (let n = 0; n < collision_list.length; n++) {
        const b = collision_list[n];
        if (b === mover) {
            continue;
        }
        if (ignore !== null ? ignore.has(b) : ignore_list.indexOf(b) !== -1) {
            continue;
        }
        if (b.is_vehicle && b.ai.vehicle_disabled) {
            continue;
        }
        if (b.is_building || b.blocks_los || (py_bool(b.bounding_circles) && b.wall_material)) {
            // Broad phase: skip wall-circle tests when the swept segment
            // misses the building's overall radius.
            const reach = b._collision_cache_ready === true
                ? b.footprint_radius
                : building_footprint_radius(b);
            if (reach <= 0 || segment_misses_building(p1, p2, b, reach)) {
                continue;
            }
            const crossings = merged_wall_crossings(p1, p2, b);
            for (let i = 0; i < crossings.length; i++) {
                hits.push({
                    "object": b,
                    "t": crossings[i][0],
                    "t_exit": crossings[i][1],
                    "wall": true,
                });
            }
            continue;
        }
        const radius = Number(b.collision_radius) || 0;
        if (
            radius <= 0
            || segment_intersects_circle_xy(
                p1, p2, b.world_coords[0], b.world_coords[1], radius
            ) === false
        ) {
            continue;
        }
        const t = object_segment_entry_t(p1, p2, b);
        if (t !== Infinity) {
            hits.push({
                "object": b,
                "t": t,
                "t_exit": t,
                "wall": false,
            });
        }
    }
    hits.sort(hit_order);
    return hits;
}

export function ensure_building_collision_cache(building: any): void {
    // Buildings keep a fixed wall layout, so footprint and interior bounds
    // are computed once and reused by LOS and projectile collision.
    if (building._collision_cache_ready === true) {
        return;
    }
    let radius = Number(building.collision_radius) || 0;
    let min_x = 0;
    let max_x = 0;
    let min_y = 0;
    let max_y = 0;
    let has_walls = false;
    if (py_bool(building.bounding_circles)) {
        has_walls = true;
        min_x = Infinity;
        max_x = -Infinity;
        min_y = Infinity;
        max_y = -Infinity;
        for (const circle of building.bounding_circles) {
            const offset = circle[0];
            const extent = math.sqrt(offset[0] * offset[0] + offset[1] * offset[1]) + circle[1];
            if (extent > radius) {
                radius = extent;
            }
            if (offset[0] < min_x) {
                min_x = offset[0];
            }
            if (offset[0] > max_x) {
                max_x = offset[0];
            }
            if (offset[1] < min_y) {
                min_y = offset[1];
            }
            if (offset[1] > max_y) {
                max_y = offset[1];
            }
        }
    }
    building.footprint_radius = radius;
    building.interior_min_x = min_x;
    building.interior_max_x = max_x;
    building.interior_min_y = min_y;
    building.interior_max_y = max_y;
    building._has_wall_circles = has_walls;
    building._collision_cache_ready = true;
}

export function bake_building_wall_circles(building: any): void {
    // Buildings never move or turn after spawn. Transform wall circles
    // into world space once and keep that list on the object.
    if (building == null) {
        return;
    }
    if (!py_bool(building.bounding_circles)) {
        building.world_wall_circles = [];
        return;
    }
    const rotation = Number(building.rotation_angle) || 0;
    const wx = building.world_coords[0];
    const wy = building.world_coords[1];
    const angle_rad = math.radians(rotation);
    const sin_a = math.sin(angle_rad);
    const cos_a = math.cos(angle_rad);
    const circles: number[][] = [];
    for (let i = 0; i < building.bounding_circles.length; i++) {
        const circle = building.bounding_circles[i];
        const lx = circle[0][0];
        const ly = circle[0][1];
        circles.push([
            wx + lx * sin_a + ly * cos_a,
            wy + lx * cos_a - ly * sin_a,
            circle[1],
        ]);
    }
    building.world_wall_circles = circles;
}

export function world_wall_circles(building: any): number[][] {
    // Spawn-time world circles. Collision checks read this list as stored.
    if (building == null || building.world_wall_circles == null) {
        return [];
    }
    return building.world_wall_circles;
}

export function building_footprint_radius(building: any): number {
    // Broadphase radius that covers collision_radius and every rotated wall
    // circle. Corners of rectangular buildings can sit past collision_radius.
    ensure_building_collision_cache(building);
    return building.footprint_radius;
}

export function world_to_building_local(coords: number[], building: any): number[] {
    // Inverse of calculate_relative_position for this building's rotation.
    const dx = coords[0] - building.world_coords[0];
    const dy = coords[1] - building.world_coords[1];
    const angle_rad = math.radians(Number(building.rotation_angle) || 0);
    const sin_a = math.sin(angle_rad);
    const cos_a = math.cos(angle_rad);
    return [
        dx * sin_a + dy * cos_a,
        dx * cos_a - dy * sin_a,
    ];
}

function local_ray_hits_wall(building: any, lx: number, ly: number, dx: number, dy: number, max_t: number): boolean {
    // True if a local-frame ray hits any wall circle before max_t.
    for (const circle of building.bounding_circles) {
        const cx = circle[0][0];
        const cy = circle[0][1];
        const radius = circle[1];
        const fx = lx - cx;
        const fy = ly - cy;
        const a = dx * dx + dy * dy;
        const b = 2 * (fx * dx + fy * dy);
        const c = fx * fx + fy * fy - radius * radius;
        const disc = b * b - 4 * a * c;
        if (disc < 0) {
            continue;
        }
        const sqrt_disc = math.sqrt(disc);
        const t0 = (-b - sqrt_disc) / (2 * a);
        const t1 = (-b + sqrt_disc) / (2 * a);
        if ((t0 >= 0 && t0 <= max_t) || (t1 >= 0 && t1 <= max_t) || (t0 < 0 && t1 > 0)) {
            return true;
        }
    }
    return false;
}

export function point_inside_building(coords: number[], building: any): boolean {
    // True only when the point is inside the wall-enclosed interior.
    // collision_radius and building_list are too wide: they include ground
    // just outside the walls, which must not get a free LOS exemption.
    ensure_building_collision_cache(building);
    if (building._has_wall_circles !== true) {
        const radius = Number(building.collision_radius) || 0;
        return radius > 0 && get_distance(coords, building.world_coords) < radius;
    }

    const local = world_to_building_local(coords, building);
    const lx = local[0];
    const ly = local[1];
    if (
        lx <= building.interior_min_x
        || lx >= building.interior_max_x
        || ly <= building.interior_min_y
        || ly >= building.interior_max_y
    ) {
        return false;
    }

    // Courtyards and ruin gaps sit inside the wall AABB but are not enclosed.
    // A doorway can open one side, so three blocked cardinal rays still count
    // as interior.
    let enclosed = 0;
    if (local_ray_hits_wall(building, lx, ly, 1, 0, building.interior_max_x - lx + 1)) {
        enclosed += 1;
    }
    if (local_ray_hits_wall(building, lx, ly, -1, 0, lx - building.interior_min_x + 1)) {
        enclosed += 1;
    }
    if (local_ray_hits_wall(building, lx, ly, 0, 1, building.interior_max_y - ly + 1)) {
        enclosed += 1;
    }
    if (local_ray_hits_wall(building, lx, ly, 0, -1, ly - building.interior_min_y + 1)) {
        enclosed += 1;
    }
    return enclosed >= 3;
}

export function segment_hits_building(p1: number[], p2: number[], building: any): boolean {
    // True if segment p1-p2 hits a building wall.
    //
    // collision_radius (plus any corner overhang) is only a cheap reject.
    // The actual test uses rotated bounding_circles so doorways, courtyards,
    // and ruin gaps stay open. Buildings with no wall circles fall back to
    // the collision_radius disk.
    const footprint = building_footprint_radius(building);
    if (footprint <= 0) {
        return false;
    }
    if (segment_intersects_circle(p1, p2, building.world_coords, footprint) === false) {
        return false;
    }
    if (py_bool(building.bounding_circles)) {
        const circles = building.world_wall_circles;
        if (circles == null) {
            return false;
        }
        const dx = p2[0] - p1[0];
        const dy = p2[1] - p1[1];
        const a = dx * dx + dy * dy;
        for (let i = 0; i < circles.length; i++) {
            const circle = circles[i];
            const radius = circle[2];
            if (radius <= 0) {
                continue;
            }
            if (
                circle[0] + radius < (p1[0] < p2[0] ? p1[0] : p2[0])
                || circle[0] - radius > (p1[0] > p2[0] ? p1[0] : p2[0])
                || circle[1] + radius < (p1[1] < p2[1] ? p1[1] : p2[1])
                || circle[1] - radius > (p1[1] > p2[1] ? p1[1] : p2[1])
            ) {
                continue;
            }
            const fx = p1[0] - circle[0];
            const fy = p1[1] - circle[1];
            const radius_sq = radius * radius;
            if (a < 1e-12) {
                if ((fx * fx + fy * fy) <= radius_sq) {
                    return true;
                }
                continue;
            }
            let t = -(fx * dx + fy * dy) / a;
            if (t < 0.0) {
                t = 0.0;
            } else if (t > 1.0) {
                t = 1.0;
            }
            const closest_x = p1[0] + t * dx - circle[0];
            const closest_y = p1[1] + t * dy - circle[1];
            if ((closest_x * closest_x + closest_y * closest_y) <= radius_sq) {
                return true;
            }
        }
        return false;
    }
    return segment_intersects_circle(
        p1, p2, building.world_coords, building.collision_radius
    );
}

export function wall_lies_between(burst: number[], target: number[], building: any): boolean {
    // True only when a wall of this building stands between the burst and
    // the target. A blast that merely touches a wall does not attenuate
    // targets on the same side of that wall.
    if (!segment_hits_building(burst, target, building)) {
        return false;
    }
    const burst_inside = point_inside_building(burst, building);
    const target_inside = point_inside_building(target, building);
    if (burst_inside && target_inside) {
        return false;
    }
    if (burst_inside !== target_inside) {
        return true;
    }
    const crossings = building_wall_crossings(burst, target, building);
    return crossings.length >= 2;
}

export function get_column_coords(initial_coords: number[], diameter: number, count: number, rotation_degrees: number, width: number): number[][] {
    // Returns an array of world coordinates to arrange 'count' of objects in columns.
    // The columns are rotated by 'rotation_degrees' and have 'width' number of objects wide.

    const coords: number[][] = [];
    const x = py_floordiv(count, width); // Number of rows needed
    const x_remaining = py_mod(count, width); // Remaining objects for the last row if any
    void x;
    void x_remaining;

    // Convert rotation to radians for math functions
    const theta = math.radians(rotation_degrees);
    const cos_theta = math.cos(theta);
    const sin_theta = math.sin(theta);

    const x0 = initial_coords[0];
    const y0 = initial_coords[1];

    for (let i = 0; i < count; i++) {
        // Compute column (x) and row (y) indices
        const col = py_mod(i, width);
        const row = py_floordiv(i, width);

        // Position in unrotated grid
        const x_grid = col * diameter;
        const y_grid = row * diameter;

        // Apply rotation
        const x_rotated = x_grid * cos_theta - y_grid * sin_theta;
        const y_rotated = x_grid * sin_theta + y_grid * cos_theta;

        // Translate back to initial coordinates
        const x_x_final = x0 + x_rotated;
        const y_final = y0 + y_rotated;

        coords.push([x_x_final, y_final]);
    }

    return coords;
}

export function get_grid_coords(initial_coords: number[], diameter: number, count: number): number[][] {
    // returns an array of world_coords to grid spawn a 'count' of objects.
    const grid_coords: number[][] = [];
    const column_count = get_optimal_column_count(count);
    const column_max = initial_coords[0] + (column_count - 1) * diameter;
    const last_coord = copy(initial_coords);

    for (let n = 0; n < count; n++) {
        void n;
        grid_coords.push(last_coord.slice()); // Append first, then increment
        if (last_coord[0] >= column_max) {
            last_coord[0] = initial_coords[0];
            last_coord[1] += diameter;
        } else {
            last_coord[0] += diameter;
        }
    }
    return grid_coords;
}

export function get_heading_vector(location: number[], destination: number[]): number[] {
    // normalized vector representing the heading (direction) to a target

    // location = [float,float]
    // destination = [float,float]
    const vec_to_dest = [destination[0] - location[0], destination[1] - location[1]];
    const heading = get_normalized(vec_to_dest);
    return heading;
}

function _heading_from_rotation_cached(rotation: number): [number, number] {
    // cached pure result as a tuple so the cache never holds a shared mutable list
    const key = Object.is(rotation, -0) ? 0 : rotation;
    const hit = _heading_cache.get(key);
    if (hit) {
        _heading_cache.delete(key);
        _heading_cache.set(key, hit);
        return hit;
    }
    const r = math.radians(rotation);
    const b0 = -math.sin(r);
    const b1 = -math.cos(r);
    const l = math.sqrt(b0 * b0 + b1 * b1);
    let result: [number, number];
    if (l === 0) {
        result = [0.0, 0.0];
    } else {
        result = [b0 / l, b1 / l];
    }
    _heading_cache.set(key, result);
    if (_heading_cache.size > _HEADING_CACHE_MAX) {
        const oldest = _heading_cache.keys().next().value;
        _heading_cache.delete(oldest);
    }
    return result;
}

export function get_heading_from_rotation(rotation: number): number[] {
    // normalized heading vector for a rotation (degrees). always a fresh list.
    const h = _heading_from_rotation_cached(rotation);
    return [h[0], h[1]];
}

export function get_normalized(vec2: number[]): number[] {
    const l = math.sqrt(vec2[0] * vec2[0] + vec2[1] * vec2[1]);
    // Python catches ZeroDivisionError and returns [0., 0.].
    // JS 0/0 is NaN, so the zero-length case is handled here.
    if (l === 0) {
        return [0.0, 0.0];
    }
    return [vec2[0] / l, vec2[1] / l];
}

export function get_normalized_angle(degrees: number): number {
    // Round after wrapping. Tiny negatives such as -0.004 become 359.996,
    // which rounds to 360 and must land on 0 so the result stays in [0, 360).
    let angle = py_round(py_mod(degrees, 360), 2);
    if (angle >= 360 || angle < 0 || Object.is(angle, -0)) {
        return 0;
    }
    return angle;
}

export function get_optimal_column_count(amount: number): number {
    // Calculates an optimal column count that balances columns and rows

    if (amount <= 0) {
        return 1; // Return 1 for zero or negative amounts for practical reasons
    }

    let optimal_columns = 1;
    let min_diff = Infinity;

    for (let columns = 1; columns < amount + 1; columns++) {
        const rows = -py_floordiv(-amount, columns); // Ceiling division to get the number of rows
        const diff = Math.abs(columns - rows);
        if (diff < min_diff) {
            min_diff = diff;
            optimal_columns = columns;
        } else if (diff === min_diff && columns > optimal_columns) {
            optimal_columns = columns; // Prefer more columns if the difference is the same
        }
    }

    return optimal_columns;
}

function cell_key(cx: number, cy: number): string {
    return cx + "," + cy;
}

// grok4 came up with this after a good 5 minutes of thinking and web search.
// seems faster..
export function get_random_constrained_coords_v2(starting_coordinate: number[], max_size: number, minimum_separation: number, count: number, avoid_coords_in: any, avoid_coords_separation: number): number[][] {
    // Generates a list of map coordinates with specified constraints.
    // Coordinates are whole numbers (integers).
    // If max_attempts are exhausted, increases max_size by 1000 and retries.

    const avoid_coords = Array.prototype.slice.call(avoid_coords_in); // Ensure it's a list

    const min_sep_sq = minimum_separation ** 2;
    const min_avoid_sep_sq = avoid_coords_separation ** 2;

    let current_max_size = max_size;
    const size_increment = 1000;
    const retry_limit = 10;
    let retries = 0;

    // Fixed set of relative neighbor offsets (covers up to ~2 cells away in each direction)
    const dxdy = [[-1, -2], [0, -2], [1, -2], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1],
        [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1],
        [-1, 2], [0, 2], [1, 2]];

    while (retries < retry_limit) {
        const coordinates: number[][] = [];

        const max_attempts = count * 1000; // Consider increasing this to 10000+ if still failing often
        let attempts = 0;

        const min_x = starting_coordinate[0] - current_max_size;
        const min_y = starting_coordinate[1] - current_max_size;

        // Grid setup for generated coordinates
        const a = minimum_separation / math.sqrt(2);
        const cells: Record<string, number> = {}; // (cx, cy): index in coordinates

        let avoid_cells: Record<string, number[]> = {};
        let get_cell_avoid: (x: number, y: number) => [number, number];

        // Grid setup for avoid_coords (only if separation is positive)
        if (avoid_coords_separation > 0) {
            const a_avoid = avoid_coords_separation / math.sqrt(2);
            avoid_cells = {};
            for (let i = 0; i < avoid_coords.length; i++) {
                const coord = avoid_coords[i];
                const cx = math.floor((coord[0] - min_x) / a_avoid);
                const cy = math.floor((coord[1] - min_y) / a_avoid);
                const cell = cell_key(cx, cy);
                if (!(cell in avoid_cells)) {
                    avoid_cells[cell] = [];
                }
                avoid_cells[cell].push(i);
            }

            get_cell_avoid = function (x: number, y: number): [number, number] {
                return [math.floor((x - min_x) / a_avoid), math.floor((y - min_y) / a_avoid)];
            };
        } else {
            get_cell_avoid = function (x: number, y: number): [number, number] {
                return get_cell(x, y);
            };
        }

        function get_cell(x: number, y: number): [number, number] {
            return [math.floor((x - min_x) / a), math.floor((y - min_y) / a)];
        }

        function get_neighbours(coords: [number, number], is_avoid: boolean = false): number[] {
            const neighbours: number[] = [];
            for (const pair of dxdy) {
                const nc = cell_key(coords[0] + pair[0], coords[1] + pair[1]);
                if (is_avoid) {
                    if (nc in avoid_cells) {
                        for (const idx of avoid_cells[nc]) {
                            neighbours.push(idx);
                        }
                    }
                } else {
                    if (nc in cells) {
                        neighbours.push(cells[nc]);
                    }
                }
            }
            return neighbours;
        }

        while (coordinates.length < count && attempts < max_attempts) {
            const offset_x = random.randint(-current_max_size, current_max_size);
            const x = starting_coordinate[0] + offset_x;
            const offset_y = random.randint(-current_max_size, current_max_size);
            const y = starting_coordinate[1] + offset_y;
            let too_close = false;

            // Check against generated coordinates (only nearby via grid)
            const cell = get_cell(x, y);
            const neigh_idxs = get_neighbours(cell, false);
            for (const idx of neigh_idxs) {
                const coord = coordinates[idx];
                const dx = coord[0] - x;
                const dy = coord[1] - y;
                if (dx * dx + dy * dy < min_sep_sq) {
                    too_close = true;
                    break;
                }
            }
            if (too_close) {
                attempts += 1;
                continue;
            }

            // Check against avoid_coords (only nearby via grid)
            if (avoid_coords_separation > 0) {
                const cell_avoid = get_cell_avoid(x, y);
                const neigh_avoid_idxs = get_neighbours(cell_avoid, true);
                for (const idx of neigh_avoid_idxs) {
                    const coord = avoid_coords[idx];
                    const dx = coord[0] - x;
                    const dy = coord[1] - y;
                    if (dx * dx + dy * dy < min_avoid_sep_sq) {
                        too_close = true;
                        break;
                    }
                }
                if (too_close) {
                    attempts += 1;
                    continue;
                }
            }

            // Valid: add it
            coordinates.push([x, y]);
            cells[cell_key(cell[0], cell[1])] = coordinates.length - 1;
            attempts += 1; // Count all attempts, including successes
        }

        if (coordinates.length === count) {
            return coordinates;
        } else {
            retries += 1;
            current_max_size += size_increment;
            console.log("Attempt " + retries + ": Could only generate " + coordinates.length + " coordinates with max_size=" + (current_max_size - size_increment) + ". Increasing max_size to " + current_max_size + " and retrying...");
        }
    }

    throw new PyError("ValueError", "Failed to generate " + count + " coordinates after " + retries + " retries with max_size up to " + current_max_size + ".");
}

export function get_rotation(coords: number[], target_coords: number[]): number {
    // get rotation angle from one set of coordinates to another
    const delta_x = coords[0] - target_coords[0];
    const delta_y = coords[1] - target_coords[1];

    // Calculate the angle in radians
    const angle_rad = math.atan2(delta_x, delta_y);

    // Convert the angle to degrees and ensure it's positive
    const angle_deg = math.degrees(angle_rad);

    return get_normalized_angle(angle_deg);
}

export function get_round_vector_2(vector: number[]): number[] {
    return [py_round(vector[0], 2), py_round(vector[1], 2)];
}

export function get_transfer_results(source_amount: number, destination_amount: number, destination_maximum: number): [number, number] {
    // get resulting numbers from transfering an amount of something somewhere else

    // Calculate the amount that can be transferred without going over the maximum
    const transferable_amount = Math.min(source_amount, destination_maximum - destination_amount);

    // Update the source and destination amounts.
    // Keep full precision. Rounding both sides to 0.01 L dropped a single
    // engine tick (~0.000165 L) back to zero, so the tank never decreased
    // and fuel_consumed climbed with nowhere to go. Container pours use
    // this too; they still cannot fill past destination_maximum.
    source_amount -= transferable_amount;
    destination_amount += transferable_amount;

    return [source_amount, destination_amount];
}

export function get_vector_addition(first_vec: number[], second_vec: number[]): number[] {
    // add together two vector 2s
    const result = [first_vec[0] + second_vec[0], first_vec[1] + second_vec[1]];
    return result;
}

export function get_vector_length(vec2: number[]): number {
    return math.sqrt(vec2[0] * vec2[0] + vec2[1] * vec2[1]);
}

export function get_vector_rotation(vector: number[], angle_degrees: number): number[] {
    // note this is adjusted to match how in game coordinates work
    // in the original code x and y were flipped
    // Convert angle to radians
    const angle_rad = math.radians(angle_degrees);

    // Rotation matrix applied to vector
    const y = vector[0] * math.cos(angle_rad) - vector[1] * math.sin(angle_rad);
    const x = vector[0] * math.sin(angle_rad) + vector[1] * math.cos(angle_rad);

    return [x, y];
}

export function moveAlongVector(speed: number, location: number[], heading: number[], time_passed: number): number[] {
    // returns a location vector that has been moved along a heading vector
    const travel_distance = speed * time_passed;
    const change = [heading[0] * travel_distance, heading[1] * travel_distance];
    return get_round_vector_2([location[0] + change[0], location[1] + change[1]]);
}

export function moveTowardsTarget(speed: number, location: number[], destination: number[], time_passed: number): number[] {
    const vec_to_dest = [destination[0] - location[0], destination[1] - location[1]];
    const distance = get_vector_length(vec_to_dest);
    const heading = get_normalized(vec_to_dest);
    // basically takes the minimum of distance or travel so as not to go past the target
    const travel_distance = Math.min(distance, time_passed * speed);
    const change = [heading[0] * travel_distance, heading[1] * travel_distance];
    return get_round_vector_2([location[0] + change[0], location[1] + change[1]]);
}

export function randomize_coordinates(coords: number[], amount: number): number[] {
    // randomize a set of coordinates [x,y] and return the results
    return [coords[0] + Number(random.randint(-amount, amount)), coords[1] + Number(random.randint(-amount, amount))];
}

export function randomize_position_and_rotation(worldobj: any, amount: number = 15): void {
    // takes a world object and randomizes the rotation and position
    const w = worldobj.world_coords;
    worldobj.world_coords = [w[0] + Number(random.randint(-amount, amount)), w[1] + Number(random.randint(-amount, amount))];
    worldobj.rotation_angle = Number(random.randint(0, 359));
    worldobj.reset_image = true;
}

export function regress_to_zero(v: number | null = null, time_passed: number | null = null, dead_zone: number = 0.05): number {
    // regress a variable to zero over time.
    // clamp to zero before the dead-zone check so a large timestep cannot
    // step through zero and stay on the other side.
    let variable = v as number;
    const step = 1 * (time_passed as number);
    if (variable > 0) {
        variable = Math.max(0, variable - step);
        if (variable < dead_zone) {
            variable = 0;
        }
    } else if (variable < 0) {
        variable = Math.min(0, variable + step);
        if (variable > -dead_zone) {
            variable = 0;
        }
    }

    // round
    variable = py_round(variable, 2);

    return variable;
}
