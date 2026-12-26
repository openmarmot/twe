/**
 * Shared wall-circle helpers for Eastern Front building defs.
 *
 * repo : https://github.com/openmarmot/twe
 */

export function add_rect_wall_circles(
    z: any,
    half_w: number,
    half_h: number,
    radius: number,
    door_half: number,
): void {
    const spacing = radius * 1.35;
    const inset = radius * 0.35;

    function push_span(x0: number, y0: number, x1: number, y1: number, skip_door: boolean): void {
        const dx = x1 - x0;
        const dy = y1 - y0;
        const length = Math.sqrt(dx * dx + dy * dy);
        const steps = Math.max(1, Math.round(length / spacing));
        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            const x = x0 + dx * t;
            const y = y0 + dy * t;
            if (skip_door && Math.abs(x) < door_half && y > 0) {
                continue;
            }
            z.bounding_circles.push([[x, y], radius]);
        }
    }

    push_span(-half_w + inset, -half_h + inset, half_w - inset, -half_h + inset, false);
    push_span(-half_w + inset, half_h - inset, half_w - inset, half_h - inset, door_half > 0);
    push_span(-half_w + inset, -half_h + inset, -half_w + inset, half_h - inset, false);
    push_span(half_w - inset, -half_h + inset, half_w - inset, half_h - inset, false);
}

export function add_polyline_circles(
    z: any,
    points: number[][],
    radius: number,
): void {
    const spacing = radius * 1.35;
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
            z.bounding_circles.push([[x0 + dx * t, y0 + dy * t], radius]);
        }
    }
}
