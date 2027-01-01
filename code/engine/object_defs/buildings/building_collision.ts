/**
 * Shared wall-circle helpers for Eastern Front building defs.
 *
 * Sprite offsets are converted with sprite_to_local so wall circles follow
 * the visible roof at rotation 0.
 *
 * repo : https://github.com/openmarmot/twe
 */

export function sprite_to_local(sx: number, sy: number): number[] {
    // get_vector_rotation maps local +Y onto world +X at rotation 0.
    // Sprite +X is world +X, so a sprite offset (sx, sy) is local [sy, sx].
    return [sy, sx];
}

export function push_sprite_circle(
    z: any,
    sx: number,
    sy: number,
    radius: number,
): void {
    z.bounding_circles.push([sprite_to_local(sx, sy), radius]);
}

export function add_sprite_polyline_circles(
    z: any,
    points: number[][],
    radius: number,
): void {
    const spacing = radius * 1.15;
    for (let i = 0; i < points.length - 1; i++) {
        const x0 = points[i][0];
        const y0 = points[i][1];
        const x1 = points[i + 1][0];
        const y1 = points[i + 1][1];
        const dx = x1 - x0;
        const dy = y1 - y0;
        const length = Math.sqrt(dx * dx + dy * dy);
        const steps = Math.max(1, Math.round(length / spacing));
        for (let s = 0; s <= steps; s++) {
            const t = s / steps;
            push_sprite_circle(z, x0 + dx * t, y0 + dy * t, radius);
        }
    }
}

export function add_sprite_rect_wall_circles(
    z: any,
    half_w: number,
    half_h: number,
    radius: number,
    door_half: number,
    door_cx: number = 0,
): void {
    const spacing = radius * 1.15;
    const inset = radius * 0.25;
    const south_y = half_h - inset;

    function push_span(x0: number, y0: number, x1: number, y1: number): void {
        const dx = x1 - x0;
        const dy = y1 - y0;
        const length = Math.sqrt(dx * dx + dy * dy);
        const steps = Math.max(1, Math.round(length / spacing));
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            push_sprite_circle(z, x0 + dx * t, y0 + dy * t, radius);
        }
    }

    push_span(-half_w + inset, -half_h + inset, half_w - inset, -half_h + inset);
    push_span(-half_w + inset, south_y, half_w - inset, south_y);
    push_span(-half_w + inset, -half_h + inset, -half_w + inset, half_h - inset);
    push_span(half_w - inset, -half_h + inset, half_w - inset, half_h - inset);

    if (door_half > 0) {
        cut_sprite_door(z, door_cx, south_y, door_half, radius + 2, radius, true);
    }
}

export function add_sprite_circle_wall_circles(
    z: any,
    ring_radius: number,
    radius: number,
    gap_angle: number | null,
    gap_half: number,
    cx: number = 0,
    cy: number = 0,
): void {
    const spacing = radius * 1.15;
    const steps = Math.max(8, Math.round((Math.PI * 2 * ring_radius) / spacing));
    for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        if (gap_angle !== null) {
            let diff = ang - gap_angle;
            while (diff > Math.PI) {
                diff -= Math.PI * 2;
            }
            while (diff < -Math.PI) {
                diff += Math.PI * 2;
            }
            if (Math.abs(diff) < gap_half) {
                continue;
            }
        }
        push_sprite_circle(
            z,
            cx + Math.cos(ang) * ring_radius,
            cy + Math.sin(ang) * ring_radius,
            radius,
        );
    }
}

function circle_in_door(
    circle: any,
    sx: number,
    sy: number,
    half_along: number,
    half_across: number,
    radius: number,
    along_x: boolean,
): boolean {
    const dx = circle[0][1] - sx;
    const dy = circle[0][0] - sy;
    if (along_x) {
        return Math.abs(dx) < half_along + radius && Math.abs(dy) <= half_across;
    }
    return Math.abs(dy) < half_along + radius && Math.abs(dx) <= half_across;
}

export function cut_sprite_doors(
    z: any,
    doors: number[][],
    half_across: number,
    radius: number,
    along_x: boolean,
    jamb_radius: number = radius,
): void {
    // doors: [sx, sy, half_along]. Cut every opening first, then add jambs,
    // so a later door cannot delete an earlier jamb.
    const kept: any[] = [];
    for (let i = 0; i < z.bounding_circles.length; i++) {
        const circle = z.bounding_circles[i];
        let drop = false;
        for (let d = 0; d < doors.length; d++) {
            if (circle_in_door(circle, doors[d][0], doors[d][1], doors[d][2], half_across, radius, along_x)) {
                drop = true;
                break;
            }
        }
        if (!drop) {
            kept.push(circle);
        }
    }
    z.bounding_circles = kept;
    for (let d = 0; d < doors.length; d++) {
        const sx = doors[d][0];
        const sy = doors[d][1];
        const half_along = doors[d][2];
        if (along_x) {
            push_sprite_circle(z, sx - half_along - jamb_radius, sy, jamb_radius);
            push_sprite_circle(z, sx + half_along + jamb_radius, sy, jamb_radius);
        } else {
            push_sprite_circle(z, sx, sy - half_along - jamb_radius, jamb_radius);
            push_sprite_circle(z, sx, sy + half_along + jamb_radius, jamb_radius);
        }
    }
}

export function cut_sprite_door(
    z: any,
    sx: number,
    sy: number,
    half_along: number,
    half_across: number,
    radius: number,
    along_x: boolean,
): void {
    // Open a sprite-space doorway whose clear gap matches the art.
    // Only circles whose centers sit in the door band are removed, so
    // nearby corners stay. Jamb circles then close the wall up to the
    // door edges.
    cut_sprite_doors(z, [[sx, sy, half_along]], half_across, radius, along_x);
}

export function clear_sprite_door(
    z: any,
    sx: number,
    sy: number,
    half_along_x: number,
    half_along_y: number,
): void {
    // Compatibility wrapper. Prefer cut_sprite_door, which keeps corners
    // and leaves a clear gap equal to the sprite opening.
    const along_x = half_along_x >= half_along_y;
    const radius = 16;
    if (along_x) {
        cut_sprite_door(z, sx, sy, half_along_x, half_along_y + radius, radius, true);
    } else {
        cut_sprite_door(z, sx, sy, half_along_y, half_along_x + radius, radius, false);
    }
}

export function offset_sprite_circles(
    z: any,
    sx: number,
    sy: number,
    start_index: number = 0,
): void {
    const local = sprite_to_local(sx, sy);
    for (let i = start_index; i < z.bounding_circles.length; i++) {
        z.bounding_circles[i][0][0] += local[0];
        z.bounding_circles[i][0][1] += local[1];
    }
}

export function add_sprite_ellipse_wall_circles(
    z: any,
    rx: number,
    ry: number,
    radius: number,
    gap_angle: number | null,
    gap_half: number,
): void {
    const spacing = radius * 1.15;
    const peri = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
    const steps = Math.max(16, Math.round(peri / spacing));
    for (let i = 0; i < steps; i++) {
        const ang = (i / steps) * Math.PI * 2;
        if (gap_angle !== null) {
            let diff = ang - gap_angle;
            while (diff > Math.PI) {
                diff -= Math.PI * 2;
            }
            while (diff < -Math.PI) {
                diff += Math.PI * 2;
            }
            if (Math.abs(diff) < gap_half) {
                continue;
            }
        }
        push_sprite_circle(
            z,
            Math.cos(ang) * rx,
            Math.sin(ang) * ry,
            radius,
        );
    }
}

export function add_sprite_u_wall_circles(
    z: any,
    half_w: number,
    half_h: number,
    wall: number,
    radius: number,
): void {
    const inner_w = half_w - wall;
    const inner_top = -half_h + wall;
    const spacing = radius * 0.95;
    for (let y = -half_h + radius * 0.4; y <= half_h - radius * 0.2; y += spacing) {
        for (let x = -half_w + radius * 0.4; x <= half_w - radius * 0.4; x += spacing) {
            const in_back = y <= inner_top;
            const in_left = x <= -inner_w;
            const in_right = x >= inner_w;
            if (in_back || in_left || in_right) {
                push_sprite_circle(z, x, y, radius);
            }
        }
    }
}

