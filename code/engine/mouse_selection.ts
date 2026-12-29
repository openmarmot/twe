/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Click selection for the tactical view and the strategic map.
 * Hits use the visible sprite body, then draw order. A vehicle no longer
 * wins just because its center is within 75 screen pixels.
 */

import * as pygame from "../ts_compat/pygame_shim.js";

// Extra screen pixels around a small unit when the cursor is not on any
// visible body. Kept in screen space so zoomed-out infantry stays clickable.
export const SMALL_UNIT_FORGIVE_PX = 12;
// Tiny slop on the visible body so a 1px rounding miss still counts.
export const DIRECT_HIT_SLOP_PX = 1.5;
export const STRATEGIC_MAP_MAX_DISTANCE = 75;
const ALPHA_MIN = 8;
const SMALL_UNIT_SOURCE_EXTENT_PX = 48;
const VEHICLE_HALO_MIN_PX = 4;
const VEHICLE_HALO_MAX_PX = 10;
const VEHICLE_HALO_FRACTION = 0.25;

export type SelectionSpriteLookup = {
    scale: number;
    images?: any;
    opaque_bounds_for?: (image_name: string, image: any) => number[];
};

export function is_tactical_click_target(obj: any, player: any): boolean {
    if (obj == null) {
        return false;
    }
    if (obj.is_player) {
        return false;
    }
    if (
        player
        && player.ai
        && obj === player.ai.large_pickup
    ) {
        return false;
    }
    if (obj.is_ground_texture || obj.is_particle_effect) {
        return false;
    }
    // Turrets and rotors are no_save, but a click on a barrel or rotor
    // should still resolve to the parent vehicle.
    if (obj.no_save && !obj.is_turret && !obj.is_rotor) {
        return false;
    }
    return true;
}

export function is_selection_overlay(obj: any): boolean {
    return !!(obj && (obj.is_hit_marker || obj.is_map_pointer));
}

export function mounted_vehicle_of(obj: any): any {
    if (obj == null || !obj.is_human || obj.ai == null) {
        return null;
    }
    const memory = obj.ai.memory;
    if (memory == null) {
        return null;
    }
    const in_crew_task = (
        memory["current_task"] === "task_vehicle_crew"
        || (
            typeof obj.ai.in_vehicle === "function"
            && obj.ai.in_vehicle()
        )
    );
    if (!in_crew_task) {
        return null;
    }
    const task = memory["task_vehicle_crew"];
    if (task == null || task["vehicle_role"] == null) {
        return null;
    }
    return task["vehicle_role"].vehicle || null;
}

export function attached_vehicle_of(obj: any): any {
    if (obj == null || obj.ai == null) {
        return null;
    }
    if (obj.is_turret || obj.is_rotor) {
        return obj.ai.vehicle || null;
    }
    return null;
}

export function resolve_selection_target(obj: any): any {
    if (obj == null) {
        return null;
    }
    const mounted = mounted_vehicle_of(obj);
    if (mounted != null) {
        return mounted;
    }
    const attached = attached_vehicle_of(obj);
    if (attached != null) {
        return attached;
    }
    return obj;
}

function object_scale(obj: any, world_scale: number): number {
    const modifier = obj && obj.scale_modifier ? obj.scale_modifier : 0;
    const scale = world_scale + modifier;
    if (scale > 0) {
        return scale;
    }
    return world_scale > 0 ? world_scale : 1;
}

function image_name_of(obj: any): string | null {
    if (
        obj == null
        || !Array.isArray(obj.image_list)
        || obj.image_index == null
    ) {
        return null;
    }
    const name = obj.image_list[obj.image_index];
    return typeof name === "string" ? name : null;
}

function source_image_of(obj: any, lookup: SelectionSpriteLookup): any {
    const name = image_name_of(obj);
    if (name && lookup.images && lookup.images[name]) {
        return lookup.images[name];
    }
    return null;
}

function source_size_of(obj: any, lookup: SelectionSpriteLookup): number[] | null {
    if (Array.isArray(obj.source_size) && obj.source_size.length >= 2) {
        return [obj.source_size[0], obj.source_size[1]];
    }
    const image = source_image_of(obj, lookup);
    if (image && typeof image.get_size === "function") {
        return image.get_size();
    }
    if (Array.isArray(obj.image_size) && obj.image_size.length >= 2) {
        const scale = object_scale(obj, lookup.scale);
        const angle = obj.rotation_angle || 0;
        const quarter = Math.abs(angle / 90 - Math.round(angle / 90)) < 0.001;
        if (scale > 0 && quarter) {
            let width = obj.image_size[0] / scale;
            let height = obj.image_size[1] / scale;
            const turns = Math.round(angle / 90) % 2;
            if (turns !== 0) {
                const swap = width;
                width = height;
                height = swap;
            }
            return [width, height];
        }
        return [obj.image_size[0], obj.image_size[1]];
    }
    return null;
}

function opaque_bounds_of(
    obj: any,
    lookup: SelectionSpriteLookup,
    source_size: number[]
): number[] {
    if (Array.isArray(obj.opaque_bounds) && obj.opaque_bounds.length >= 4) {
        return obj.opaque_bounds;
    }
    const name = image_name_of(obj);
    const image = source_image_of(obj, lookup);
    if (name && image && lookup.opaque_bounds_for) {
        const bounds = lookup.opaque_bounds_for(name, image);
        if (Array.isArray(bounds) && bounds.length >= 4) {
            return bounds;
        }
    }
    if (image && typeof image.get_opaque_bounds === "function") {
        const bounds = image.get_opaque_bounds(ALPHA_MIN);
        if (Array.isArray(bounds) && bounds.length >= 4) {
            return bounds;
        }
    }
    return [0, 0, source_size[0], source_size[1]];
}

function screen_to_source_pixel(
    obj: any,
    mouse: number[],
    lookup: SelectionSpriteLookup,
    source_size: number[]
): number[] | null {
    if (obj.screen_coords == null) {
        return null;
    }
    const scale = object_scale(obj, lookup.scale);
    const dx = mouse[0] - obj.screen_coords[0];
    const dy = mouse[1] - obj.screen_coords[1];
    // Inverse of pygame CCW sprite rotation: source-to-screen uses
    // Vector2.rotate(-angle), so screen-to-source uses rotate(+angle).
    const unrot = new pygame.math.Vector2(dx, dy).rotate(obj.rotation_angle || 0);
    const rot_off = Array.isArray(obj.image_rotation_offset)
        ? obj.image_rotation_offset
        : [0, 0];
    return [
        source_size[0] * 0.5 + rot_off[0] + unrot.x / scale,
        source_size[1] * 0.5 + rot_off[1] + unrot.y / scale,
    ];
}

function rendered_pixel_alpha(obj: any, mouse: number[]): number | null {
    const image = obj.image;
    if (
        image == null
        || image._ctx == null
        || typeof image._ctx.getImageData !== "function"
    ) {
        return null;
    }
    let offset = obj.image_blit_offset;
    if (offset == null) {
        offset = obj.image_center;
    }
    if (offset == null || obj.screen_coords == null) {
        return null;
    }
    const local_x = Math.floor(
        mouse[0] - (obj.screen_coords[0] - offset[0])
    );
    const local_y = Math.floor(
        mouse[1] - (obj.screen_coords[1] - offset[1])
    );
    const width = image.width || (image.get_size ? image.get_size()[0] : 0);
    const height = image.height || (image.get_size ? image.get_size()[1] : 0);
    if (
        local_x < 0
        || local_y < 0
        || local_x >= width
        || local_y >= height
    ) {
        return 0;
    }
    try {
        const sample = image._ctx.getImageData(local_x, local_y, 1, 1);
        if (sample && sample.data && sample.data.length >= 4) {
            return sample.data[3];
        }
    } catch (_err) {
        return null;
    }
    return null;
}

function point_in_bounds(
    point: number[],
    bounds: number[],
    slop: number
): boolean {
    return (
        point[0] >= bounds[0] - slop
        && point[1] >= bounds[1] - slop
        && point[0] <= bounds[0] + bounds[2] + slop
        && point[1] <= bounds[1] + bounds[3] + slop
    );
}

function distance_to_bounds(point: number[], bounds: number[]): number {
    const min_x = bounds[0];
    const min_y = bounds[1];
    const max_x = bounds[0] + bounds[2];
    const max_y = bounds[1] + bounds[3];
    const dx = point[0] < min_x
        ? min_x - point[0]
        : (point[0] > max_x ? point[0] - max_x : 0);
    const dy = point[1] < min_y
        ? min_y - point[1]
        : (point[1] > max_y ? point[1] - max_y : 0);
    return Math.sqrt(dx * dx + dy * dy);
}

function visible_metrics(
    obj: any,
    lookup: SelectionSpriteLookup
): { source_size: number[]; bounds: number[]; scale: number } | null {
    const source_size = source_size_of(obj, lookup);
    if (source_size == null) {
        return null;
    }
    return {
        source_size: source_size,
        bounds: opaque_bounds_of(obj, lookup, source_size),
        scale: object_scale(obj, lookup.scale),
    };
}

export function hits_visible_body(
    obj: any,
    mouse: number[],
    lookup: SelectionSpriteLookup
): boolean {
    const alpha = rendered_pixel_alpha(obj, mouse);
    if (alpha !== null) {
        if (alpha >= ALPHA_MIN) {
            return true;
        }
        // 1px slop around a visible pixel, still requiring actual sprite alpha.
        const slop = Math.ceil(DIRECT_HIT_SLOP_PX);
        for (let oy = -slop; oy <= slop; oy++) {
            for (let ox = -slop; ox <= slop; ox++) {
                if (ox === 0 && oy === 0) {
                    continue;
                }
                const nearby = rendered_pixel_alpha(
                    obj, [mouse[0] + ox, mouse[1] + oy]
                );
                if (nearby !== null && nearby >= ALPHA_MIN) {
                    return true;
                }
            }
        }
        return false;
    }

    const metrics = visible_metrics(obj, lookup);
    if (metrics == null || obj.screen_coords == null) {
        return false;
    }
    const source_pt = screen_to_source_pixel(
        obj, mouse, lookup, metrics.source_size
    );
    if (source_pt == null) {
        return false;
    }
    const slop = DIRECT_HIT_SLOP_PX / metrics.scale;
    return point_in_bounds(source_pt, metrics.bounds, slop);
}

export function distance_to_visible_body(
    obj: any,
    mouse: number[],
    lookup: SelectionSpriteLookup
): number {
    if (hits_visible_body(obj, mouse, lookup)) {
        return 0;
    }
    const metrics = visible_metrics(obj, lookup);
    if (metrics != null && obj.screen_coords != null) {
        const source_pt = screen_to_source_pixel(
            obj, mouse, lookup, metrics.source_size
        );
        if (source_pt != null) {
            return distance_to_bounds(source_pt, metrics.bounds) * metrics.scale;
        }
    }
    if (obj.screen_coords != null) {
        const dx = mouse[0] - obj.screen_coords[0];
        const dy = mouse[1] - obj.screen_coords[1];
        return Math.sqrt(dx * dx + dy * dy);
    }
    return Infinity;
}

function rendered_extent_px(
    obj: any,
    lookup: SelectionSpriteLookup
): number {
    const metrics = visible_metrics(obj, lookup);
    if (metrics == null) {
        if (Array.isArray(obj.image_size) && obj.image_size.length >= 2) {
            return Math.max(obj.image_size[0], obj.image_size[1]);
        }
        return 0;
    }
    return Math.max(metrics.bounds[2], metrics.bounds[3]) * metrics.scale;
}

function vehicle_halo_px(
    obj: any,
    lookup: SelectionSpriteLookup
): number {
    const extent = rendered_extent_px(obj, lookup);
    const halo = extent * VEHICLE_HALO_FRACTION;
    if (halo < VEHICLE_HALO_MIN_PX) {
        return VEHICLE_HALO_MIN_PX;
    }
    if (halo > VEHICLE_HALO_MAX_PX) {
        return VEHICLE_HALO_MAX_PX;
    }
    return halo;
}

function forgive_radius_px(
    obj: any,
    lookup: SelectionSpriteLookup
): number {
    if (obj.is_vehicle) {
        return vehicle_halo_px(obj, lookup);
    }
    if (obj.is_human) {
        return SMALL_UNIT_FORGIVE_PX;
    }
    const source_size = source_size_of(obj, lookup);
    if (
        source_size != null
        && Math.max(source_size[0], source_size[1]) <= SMALL_UNIT_SOURCE_EXTENT_PX
    ) {
        return SMALL_UNIT_FORGIVE_PX;
    }
    return 0;
}

function draw_rank(obj: any, index: number): number {
    const level = typeof obj.render_level === "number" ? obj.render_level : 0;
    return level * 1000000 + index;
}

function distance_to_center(obj: any, mouse: number[]): number {
    if (obj.screen_coords == null) {
        return Infinity;
    }
    const dx = mouse[0] - obj.screen_coords[0];
    const dy = mouse[1] - obj.screen_coords[1];
    return Math.sqrt(dx * dx + dy * dy);
}

function better_drawn(
    current: { obj: any; rank: number; dist: number } | null,
    next: { obj: any; rank: number; dist: number }
): { obj: any; rank: number; dist: number } {
    if (current == null) {
        return next;
    }
    if (next.rank > current.rank) {
        return next;
    }
    if (next.rank === current.rank && next.dist < current.dist) {
        return next;
    }
    return current;
}

function better_nearest(
    current: { obj: any; rank: number; dist: number } | null,
    next: { obj: any; rank: number; dist: number }
): { obj: any; rank: number; dist: number } {
    if (current == null) {
        return next;
    }
    if (next.dist < current.dist) {
        return next;
    }
    if (next.dist === current.dist && next.rank > current.rank) {
        return next;
    }
    return current;
}

function pick_direct_hit(
    candidates: any[],
    mouse: number[],
    lookup: SelectionSpriteLookup,
    include_overlays: boolean
): any {
    let best: { obj: any; rank: number; dist: number } | null = null;
    for (let i = 0; i < candidates.length; i++) {
        const obj = candidates[i];
        if (obj == null || obj.screen_coords == null) {
            continue;
        }
        if (is_selection_overlay(obj) !== include_overlays) {
            continue;
        }
        if (!hits_visible_body(obj, mouse, lookup)) {
            continue;
        }
        best = better_drawn(best, {
            obj: obj,
            rank: draw_rank(obj, i),
            dist: distance_to_center(obj, mouse),
        });
    }
    return best;
}

export function pick_clicked_object(
    candidates: any[],
    mouse: number[],
    lookup: SelectionSpriteLookup
): any {
    // Pass 1: cursor is on a visible unit body. Highest draw order wins.
    // Overlays such as hit markers and map pointers wait until no unit is hit.
    const unit_hit = pick_direct_hit(candidates, mouse, lookup, false);
    if (unit_hit !== null) {
        return resolve_selection_target(unit_hit.obj);
    }

    // Pass 2: nothing visible under the cursor. Small units and vehicles
    // get a modest screen-space halo. Prefer the nearest candidate so a
    // rifle 2px away beats a soldier 7px away.
    let best_forgive: { obj: any; rank: number; dist: number } | null = null;
    for (let i = 0; i < candidates.length; i++) {
        const obj = candidates[i];
        if (obj == null || obj.screen_coords == null) {
            continue;
        }
        if (is_selection_overlay(obj)) {
            continue;
        }
        const radius = forgive_radius_px(obj, lookup);
        if (radius <= 0) {
            continue;
        }
        const dist = distance_to_visible_body(obj, mouse, lookup);
        if (dist > radius) {
            continue;
        }
        best_forgive = better_nearest(best_forgive, {
            obj: obj,
            rank: draw_rank(obj, i),
            dist: dist,
        });
    }
    if (best_forgive !== null) {
        return resolve_selection_target(best_forgive.obj);
    }

    // Pass 3: overlays remain inspectable on empty ground.
    const overlay_hit = pick_direct_hit(candidates, mouse, lookup, true);
    if (overlay_hit !== null) {
        return overlay_hit.obj;
    }
    return null;
}

export function pick_strategic_map_square(
    squares: any[],
    mouse: number[]
): any {
    let best = null;
    let best_dist = Infinity;
    for (const square of squares) {
        if (square == null || square.screen_coords == null) {
            continue;
        }
        const dist = distance_to_center(square, mouse);
        let hit = dist < STRATEGIC_MAP_MAX_DISTANCE;
        if (
            !hit
            && Array.isArray(square.image_size)
            && square.image_size.length >= 2
        ) {
            const half_w = square.image_size[0] * 0.5;
            const half_h = square.image_size[1] * 0.5;
            hit = (
                Math.abs(mouse[0] - square.screen_coords[0]) <= half_w
                && Math.abs(mouse[1] - square.screen_coords[1]) <= half_h
            );
        }
        if (hit && dist < best_dist) {
            best = square;
            best_dist = dist;
        }
    }
    return best;
}
