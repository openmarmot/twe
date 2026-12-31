/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : road graph used by map generation. main_road stays straight and
 * is placed independently of the town cluster. dirt_road and country_track
 * use gentle polylines. towns keep their scattered (x, y) and join a
 * highway-anchored road graph, including town-to-town links.
 */

import * as random from "../ts_compat/random.js";
import { MapObject } from "./map_object.js";
import * as math_2d from "./math_2d.js";
import {
    ROAD_SEGMENT_LENGTH,
    ROAD_TYPES,
    RoadCorridor,
    point_in_corridor,
    road_corridor_half,
    road_half_width,
} from "./road_types.js";

export type RoadSegment = {
    start: number[];
    end: number[];
    width: number;
    road_type: string;
};

export type AirportBox = {
    min_x: number;
    min_y: number;
    max_x: number;
    max_y: number;
};

export type TownStreet = {
    town_x: number;
    town_y: number;
    streets: number[][][];
    local_streets: number[][][];
    tracks: number[][][];
    farms: number[][];
    highway: number[][];
    on_main: boolean;
    layout: string;
    sides: string;
};

export type RoadLink = {
    from: number;
    to: number;
    road_type: string;
};

export type RoadNetwork = {
    segments: RoadSegment[];
    corridors: RoadCorridor[];
    map_objects: MapObject[];
    main_axis: string;
    main_offset: number;
    main_y: number;
    map_half: number;
    streets: TownStreet[];
    links: RoadLink[];
};

const TILE_STEP = 210;
const ON_MAIN_DIST = 340;

function copy_coord(c: number[]): number[] {
    return [c[0], c[1]];
}

function segment_corridor(seg: RoadSegment): RoadCorridor {
    const def = ROAD_TYPES[seg.road_type];
    return {
        start: copy_coord(seg.start),
        end: copy_coord(seg.end),
        width: seg.width,
        road_type: seg.road_type,
        half_width: seg.width / 2.0,
        corridor_half: road_corridor_half(def),
    };
}

function add_segment(
    network: RoadNetwork, start: number[], end: number[], road_type: string
): void {
    const def = ROAD_TYPES[road_type];
    const seg: RoadSegment = {
        start: copy_coord(start),
        end: copy_coord(end),
        width: def.width,
        road_type: road_type,
    };
    network.segments.push(seg);
    network.corridors.push(segment_corridor(seg));
}

function add_polyline_segments(
    network: RoadNetwork, points: number[][], road_type: string
): void {
    for (let i = 0; i < points.length - 1; i++) {
        add_segment(network, points[i], points[i + 1], road_type);
    }
}

function place_tile(
    objects: MapObject[], identity: string, name: string,
    coords: number[], rotation: number
): void {
    objects.push(new MapObject(identity, name, coords, rotation, []));
}

function polyline_length(points: number[][]): number {
    let length = 0;
    for (let i = 0; i < points.length - 1; i++) {
        length += math_2d.get_distance(points[i], points[i + 1]);
    }
    return length;
}

function point_along(points: number[][], dist: number): number[] {
    if (points.length === 0) {
        return [0, 0];
    }
    if (dist <= 0) {
        return copy_coord(points[0]);
    }
    let remaining = dist;
    for (let i = 0; i < points.length - 1; i++) {
        const d = math_2d.get_distance(points[i], points[i + 1]);
        if (remaining <= d || i === points.length - 2) {
            const t = d < 1e-6 ? 0 : remaining / d;
            return [
                points[i][0] + (points[i + 1][0] - points[i][0]) * t,
                points[i][1] + (points[i + 1][1] - points[i][1]) * t,
            ];
        }
        remaining -= d;
    }
    return copy_coord(points[points.length - 1]);
}

function tangent_along(points: number[][], dist: number): number[] {
    const a = point_along(points, Math.max(0, dist - 8));
    const b = point_along(points, dist + 8);
    return [b[0] - a[0], b[1] - a[1]];
}

function make_curve(
    start: number[], end: number[], amplitude: number, waves: number
): number[][] {
    const dx = end[0] - start[0];
    const dy = end[1] - start[1];
    const len = Math.sqrt(dx * dx + dy * dy);
    const points = [];
    const steps = Math.max(8, Math.ceil(len / 80));
    let px = 0;
    let py = 1;
    if (len > 1e-6) {
        px = -dy / len;
        py = dx / len;
    }
    const phase = random.uniform(0, Math.PI * 2);
    const sign = random.choice([-1, 1]);
    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const envelope = Math.sin(Math.PI * t);
        const wobble = Math.sin(t * Math.PI * waves + phase) * amplitude * envelope * sign;
        points.push([
            start[0] + dx * t + px * wobble,
            start[1] + dy * t + py * wobble,
        ]);
    }
    points[0] = copy_coord(start);
    points[points.length - 1] = copy_coord(end);
    return points;
}

function densify_segment(start: number[], end: number[], step: number): number[][] {
    const dist = math_2d.get_distance(start, end);
    const points = [copy_coord(start)];
    if (dist < 1) {
        return points;
    }
    const count = Math.max(1, Math.ceil(dist / step));
    for (let i = 1; i <= count; i++) {
        const t = i / count;
        points.push([
            start[0] + (end[0] - start[0]) * t,
            start[1] + (end[1] - start[1]) * t,
        ]);
    }
    return points;
}

function box_hits_point(box: AirportBox, x: number, y: number, pad: number): boolean {
    return x >= box.min_x - pad && x <= box.max_x + pad
        && y >= box.min_y - pad && y <= box.max_y + pad;
}

function point_hits_airports(
    x: number, y: number, boxes: AirportBox[], pad: number
): boolean {
    for (let b = 0; b < boxes.length; b++) {
        if (box_hits_point(boxes[b], x, y, pad)) {
            return true;
        }
    }
    return false;
}

function polyline_hits_airports(
    points: number[][], boxes: AirportBox[], pad: number
): boolean {
    if (boxes.length === 0 || points.length === 0) {
        return false;
    }
    for (let i = 0; i < points.length; i++) {
        if (point_hits_airports(points[i][0], points[i][1], boxes, pad)) {
            return true;
        }
        if (i === 0) {
            continue;
        }
        const samples = densify_segment(points[i - 1], points[i], 70);
        for (let s = 0; s < samples.length; s++) {
            if (point_hits_airports(samples[s][0], samples[s][1], boxes, pad)) {
                return true;
            }
        }
    }
    return false;
}

function clamp_offset(value: number, map_half: number): number {
    if (value > map_half - 200) {
        return map_half - 200;
    }
    if (value < -map_half + 200) {
        return -map_half + 200;
    }
    return value;
}

function town_perp(town: any, axis: string): number {
    return axis === "horizontal" ? town.world_coords[1] : town.world_coords[0];
}

function town_cluster_stats(towns: any[], axis: string): any {
    let sum = 0;
    let min_v = town_perp(towns[0], axis);
    let max_v = min_v;
    for (let i = 0; i < towns.length; i++) {
        const v = town_perp(towns[i], axis);
        sum += v;
        if (v < min_v) {
            min_v = v;
        }
        if (v > max_v) {
            max_v = v;
        }
    }
    return {
        mean: sum / towns.length,
        min: min_v,
        max: max_v,
    };
}

function choose_main_axis(_towns: any[]): string {
    // Axis is independent of the town cluster so the highway can cut
    // across the short span or pass to one side of the settlements.
    return random.choice(["horizontal", "vertical"]);
}

function avoid_airport_offset(
    offset: number, boxes: AirportBox[], map_half: number, axis: string
): number {
    const pad = road_corridor_half(ROAD_TYPES["main_road"]) + 160;
    for (let pass = 0; pass < 10; pass++) {
        let moved = false;
        for (let i = 0; i < boxes.length; i++) {
            const box = boxes[i];
            const lo = axis === "horizontal" ? box.min_y : box.min_x;
            const hi = axis === "horizontal" ? box.max_y : box.max_x;
            if (offset >= lo - pad && offset <= hi + pad) {
                // Do not snap the highway to the keep-out edge. Leave a
                // random gap so the airfield-to-road distance can be large.
                const extra = random.uniform(400, 7000);
                const up = lo - pad - extra;
                const down = hi + pad + extra;
                const up_ok = up > -map_half + 200;
                const down_ok = down < map_half - 200;
                if (up_ok && down_ok) {
                    offset = random.choice([up, down]);
                } else if (up_ok) {
                    offset = up;
                } else if (down_ok) {
                    offset = down;
                } else {
                    offset = Math.abs(offset - up) <= Math.abs(down - offset) ? up : down;
                }
                offset = clamp_offset(offset, map_half);
                moved = true;
            }
        }
        if (!moved) {
            break;
        }
    }
    return clamp_offset(offset, map_half);
}

function choose_flanking_offset(stats: any): number {
    const dir = random.choice([-1, 1]);
    if (random.random() < 0.4) {
        // Sit near an edge of the playable town band, then push further
        // out if the cluster already leans toward that edge.
        let offset = dir * random.uniform(6800, 9800);
        if (dir > 0 && stats.max > offset - 1800) {
            offset = stats.max + random.uniform(2800, 5200);
        } else if (dir < 0 && stats.min < offset + 1800) {
            offset = stats.min - random.uniform(2800, 5200);
        }
        return offset;
    }
    return stats.mean + dir * random.uniform(3000, 7500);
}

function choose_main_offset(
    towns: any[], boxes: AirportBox[], map_half: number, axis: string
): number {
    let offset = 0;
    if (towns.length === 0 && boxes.length > 0) {
        // Airport-only maps have no town to anchor the highway. Place it
        // at random instead of leaving it on the map center line.
        // Maps without an airport keep the old center-line placement.
        offset = random.uniform(-map_half + 1200, map_half - 1200);
    } else if (towns.length === 1) {
        const stats = town_cluster_stats(towns, axis);
        const roll = random.random();
        if (roll < 0.34) {
            offset = stats.mean;
        } else if (roll < 0.52) {
            offset = stats.mean + random.choice([-1, 1]) * random.uniform(420, 1200);
        } else {
            offset = choose_flanking_offset(stats);
        }
    } else if (towns.length > 1) {
        const stats = town_cluster_stats(towns, axis);
        const roll = random.random();
        if (roll < 0.46) {
            offset = choose_flanking_offset(stats);
        } else if (roll < 0.78) {
            const town = random.choice(towns);
            const base = town_perp(town, axis);
            if (random.random() < 0.62) {
                offset = base;
            } else {
                offset = base + random.choice([-1, 1]) * random.uniform(180, 860);
            }
        } else {
            offset = stats.mean + random.uniform(-700, 700);
        }
    }
    return avoid_airport_offset(offset, boxes, map_half, axis);
}

function closest_on_main(
    tx: number, ty: number, axis: string, offset: number, map_half: number
): number[] {
    if (axis === "horizontal") {
        let x = tx;
        if (x > map_half) {
            x = map_half;
        }
        if (x < -map_half) {
            x = -map_half;
        }
        return [x, offset];
    }
    let y = ty;
    if (y > map_half) {
        y = map_half;
    }
    if (y < -map_half) {
        y = -map_half;
    }
    return [offset, y];
}

function dist_to_main(
    tx: number, ty: number, axis: string, offset: number
): number {
    if (axis === "horizontal") {
        return Math.abs(ty - offset);
    }
    return Math.abs(tx - offset);
}

function slide_join_along_main(
    join: number[], axis: string, boxes: AirportBox[], pad: number, map_half: number
): number[] {
    if (!point_hits_airports(join[0], join[1], boxes, pad)) {
        return copy_coord(join);
    }
    for (let step = 200; step <= 8000; step += 200) {
        for (let s = 0; s < 2; s++) {
            const dir = s === 0 ? 1 : -1;
            const cand = copy_coord(join);
            if (axis === "horizontal") {
                cand[0] = join[0] + dir * step;
                if (cand[0] > map_half - 80 || cand[0] < -map_half + 80) {
                    continue;
                }
            } else {
                cand[1] = join[1] + dir * step;
                if (cand[1] > map_half - 80 || cand[1] < -map_half + 80) {
                    continue;
                }
            }
            if (!point_hits_airports(cand[0], cand[1], boxes, pad)) {
                return cand;
            }
        }
    }
    return copy_coord(join);
}

function offset_from_main_edge(
    join: number[], town: number[], axis: string, inset: number
): number[] {
    const edge = copy_coord(join);
    if (axis === "horizontal") {
        const side = town[1] >= join[1] ? 1 : -1;
        edge[1] = join[1] + side * inset;
    } else {
        const side = town[0] >= join[0] ? 1 : -1;
        edge[0] = join[0] + side * inset;
    }
    return edge;
}

function lay_straight_axis(
    objects: MapObject[],
    start: number[],
    end: number[],
    road_type: string
): void {
    const def = ROAD_TYPES[road_type];
    const along_x = Math.abs(end[0] - start[0]) >= Math.abs(end[1] - start[1]);
    const rotation = along_x ? 270 : 0;
    const a0 = along_x ? start[0] : start[1];
    const a1 = along_x ? end[0] : end[1];
    const fixed = along_x ? start[1] : start[0];
    const dir = a1 >= a0 ? 1 : -1;
    const length = Math.abs(a1 - a0);
    if (length < 1) {
        return;
    }
    const count = Math.max(1, Math.ceil(length / ROAD_SEGMENT_LENGTH));
    const used = length / count;
    for (let i = 0; i < count; i++) {
        const along = a0 + dir * (used * (i + 0.5));
        const coords = along_x ? [along, fixed] : [fixed, along];
        place_tile(objects, def.identities.straight, road_type, coords, rotation);
    }
}

function lay_polyline(
    objects: MapObject[],
    points: number[][],
    road_type: string,
    cap_start: boolean,
    cap_end: boolean,
    join_start: boolean,
    join_end: boolean
): void {
    const def = ROAD_TYPES[road_type];
    const length = polyline_length(points);
    if (length < 1) {
        return;
    }
    const count = Math.max(1, Math.ceil(length / TILE_STEP));
    for (let i = 0; i < count; i++) {
        let dist = (i + 0.5) * (length / count);
        if (i === 0 && (cap_start || join_start)) {
            dist = Math.min(length, 118);
        } else if (i === count - 1 && (cap_end || join_end)) {
            dist = Math.max(0, length - 118);
        }
        const coords = point_along(points, dist);
        const tan = tangent_along(points, dist);
        const rot = math_2d.get_rotation(coords, [coords[0] + tan[0], coords[1] + tan[1]]);
        let identity = def.identities.straight;
        let tile_rot = rot;
        const back = math_2d.get_rotation(
            coords, [coords[0] - tan[0], coords[1] - tan[1]]
        );
        if (join_start && i === 0) {
            identity = def.identities.join;
            tile_rot = rot;
        } else if (join_end && i === count - 1) {
            identity = def.identities.join;
            tile_rot = back;
        } else if (cap_start && i === 0) {
            identity = def.identities.end;
            tile_rot = rot;
        } else if (cap_end && i === count - 1) {
            identity = def.identities.end;
            tile_rot = back;
        }
        place_tile(objects, identity, road_type, coords, tile_rot);
    }
}

function safe_curve(
    start: number[], end: number[], amplitude: number, waves: number,
    boxes: AirportBox[], pad: number
): number[][] {
    for (let i = 0; i < 6; i++) {
        const points = make_curve(start, end, amplitude * (1 - i * 0.15), waves);
        if (!polyline_hits_airports(points, boxes, pad)) {
            return points;
        }
    }
    const straight = densify_segment(start, end, 80);
    if (!polyline_hits_airports(straight, boxes, pad)) {
        return [copy_coord(start), copy_coord(end)];
    }
    return [];
}

function box_waypoints(box: AirportBox, pad: number): number[][] {
    const extra = pad + 220;
    const min_x = box.min_x - extra;
    const max_x = box.max_x + extra;
    const min_y = box.min_y - extra;
    const max_y = box.max_y + extra;
    const mid_x = (box.min_x + box.max_x) / 2;
    const mid_y = (box.min_y + box.max_y) / 2;
    return [
        [min_x, min_y], [max_x, min_y], [min_x, max_y], [max_x, max_y],
        [mid_x, min_y], [mid_x, max_y], [min_x, mid_y], [max_x, mid_y],
    ];
}

function path_clear(
    points: number[][], boxes: AirportBox[], pad: number
): boolean {
    return points.length >= 2 && !polyline_hits_airports(points, boxes, pad);
}

function concat_paths(a: number[][], b: number[][]): number[][] {
    const out = [];
    for (let i = 0; i < a.length; i++) {
        out.push(copy_coord(a[i]));
    }
    for (let i = 1; i < b.length; i++) {
        out.push(copy_coord(b[i]));
    }
    return out;
}

function route_leg(
    start: number[], end: number[], amplitude: number, waves: number,
    boxes: AirportBox[], pad: number
): number[][] {
    const curved = safe_curve(start, end, amplitude, waves, boxes, pad);
    if (curved.length >= 2) {
        return curved;
    }
    return [];
}

function route_around_airports(
    start: number[], end: number[], amplitude: number, waves: number,
    boxes: AirportBox[], pad: number
): number[][] {
    const direct = route_leg(start, end, amplitude, waves, boxes, pad);
    if (direct.length >= 2) {
        return direct;
    }
    let best: number[][] = [];
    let best_len = Infinity;
    for (let b = 0; b < boxes.length; b++) {
        const wps = box_waypoints(boxes[b], pad);
        for (let w = 0; w < wps.length; w++) {
            const wp = wps[w];
            if (point_hits_airports(wp[0], wp[1], boxes, pad)) {
                continue;
            }
            const leg_a = route_leg(start, wp, amplitude * 0.6, waves, boxes, pad);
            const leg_b = route_leg(wp, end, amplitude * 0.6, waves, boxes, pad);
            if (leg_a.length < 2 || leg_b.length < 2) {
                continue;
            }
            const path = concat_paths(leg_a, leg_b);
            if (!path_clear(path, boxes, pad)) {
                continue;
            }
            const length = polyline_length(path);
            if (length < best_len) {
                best = path;
                best_len = length;
            }
        }
    }
    if (best.length >= 2) {
        return best;
    }
    for (let b = 0; b < boxes.length; b++) {
        const wps = box_waypoints(boxes[b], pad);
        for (let i = 0; i < wps.length; i++) {
            for (let j = i + 1; j < wps.length; j++) {
                const a = wps[i];
                const c = wps[j];
                if (point_hits_airports(a[0], a[1], boxes, pad)
                    || point_hits_airports(c[0], c[1], boxes, pad)) {
                    continue;
                }
                const leg_a = route_leg(start, a, amplitude * 0.45, 1.2, boxes, pad);
                const leg_b = route_leg(a, c, amplitude * 0.45, 1.2, boxes, pad);
                const leg_c = route_leg(c, end, amplitude * 0.45, 1.2, boxes, pad);
                if (leg_a.length < 2 || leg_b.length < 2 || leg_c.length < 2) {
                    continue;
                }
                const path = concat_paths(concat_paths(leg_a, leg_b), leg_c);
                if (!path_clear(path, boxes, pad)) {
                    continue;
                }
                const length = polyline_length(path);
                if (length < best_len) {
                    best = path;
                    best_len = length;
                }
            }
        }
    }
    if (best.length >= 2) {
        return best;
    }
    return [];
}

function heading_unit(from: number[], to: number[]): number[] {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1e-6) {
        return [1, 0];
    }
    return [dx / len, dy / len];
}

function rotate_unit(u: number[], radians: number): number[] {
    const c = Math.cos(radians);
    const s = Math.sin(radians);
    return [u[0] * c - u[1] * s, u[0] * s + u[1] * c];
}

function add_dirt_road(
    network: RoadNetwork, points: number[][],
    cap_start: boolean, cap_end: boolean,
    join_start: boolean, join_end: boolean
): void {
    if (points.length < 2) {
        return;
    }
    add_polyline_segments(network, points, "dirt_road");
    lay_polyline(
        network.map_objects, points, "dirt_road",
        cap_start, cap_end, join_start, join_end
    );
}

function add_country_track(
    network: RoadNetwork, points: number[][], join_end: boolean = false
): void {
    if (points.length < 2) {
        return;
    }
    add_polyline_segments(network, points, "country_track");
    lay_polyline(
        network.map_objects, points, "country_track",
        false, !join_end, true, join_end
    );
}

function rural_amplitude(start: number[], end: number[]): number {
    const len = math_2d.get_distance(start, end);
    return Math.min(260, 90 + len * 0.018);
}

function signed_main(point: number[], axis: string, offset: number): number {
    return axis === "horizontal" ? point[1] - offset : point[0] - offset;
}

function point_at_main_clearance(
    a: number[], b: number[], axis: string, offset: number,
    town_sign: number, clear: number
): number[] {
    const sa = signed_main(a, axis, offset);
    const sb = signed_main(b, axis, offset);
    const target = town_sign * clear;
    const denom = sb - sa;
    const t = Math.abs(denom) < 1e-6 ? 0 : (target - sa) / denom;
    const tt = Math.max(0, Math.min(1, t));
    return [
        a[0] + (b[0] - a[0]) * tt,
        a[1] + (b[1] - a[1]) * tt,
    ];
}

function clip_street_to_town_side(
    points: number[][], axis: string, offset: number,
    town: number[], clear: number
): any {
    if (points.length < 2) {
        return { points: points, clip_start: false, clip_end: false };
    }
    const town_side = signed_main(town, axis, offset);
    if (Math.abs(town_side) < 80) {
        return { points: points, clip_start: false, clip_end: false };
    }
    const town_sign = town_side >= 0 ? 1 : -1;
    function on_town_side(p: number[]): boolean {
        return signed_main(p, axis, offset) * town_sign >= clear;
    }
    const out: number[][] = [];
    for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const ok = on_town_side(p);
        if (i === 0) {
            if (ok) {
                out.push(copy_coord(p));
            }
            continue;
        }
        const prev = points[i - 1];
        const prev_ok = on_town_side(prev);
        if (prev_ok && ok) {
            out.push(copy_coord(p));
        } else if (prev_ok && !ok) {
            out.push(point_at_main_clearance(
                prev, p, axis, offset, town_sign, clear
            ));
        } else if (!prev_ok && ok) {
            out.push(point_at_main_clearance(
                prev, p, axis, offset, town_sign, clear
            ));
            out.push(copy_coord(p));
        }
    }
    const clip_start = out.length >= 1 && !on_town_side(points[0]);
    const clip_end = out.length >= 1 && !on_town_side(points[points.length - 1]);
    return { points: out, clip_start: clip_start, clip_end: clip_end };
}

function already_linked(links: RoadLink[], a: number, b: number): boolean {
    for (let i = 0; i < links.length; i++) {
        const link = links[i];
        if ((link.from === a && link.to === b)
            || (link.from === b && link.to === a)) {
            return true;
        }
    }
    return false;
}

function connect_town_to_main(
    network: RoadNetwork, town_xy: number[], axis: string, offset: number,
    map_half: number, boxes: AirportBox[], dirt_pad: number, join_inset: number
): number[][] {
    let join = closest_on_main(town_xy[0], town_xy[1], axis, offset, map_half);
    join = slide_join_along_main(
        join, axis, boxes, dirt_pad + 40, map_half
    );
    const edge = offset_from_main_edge(join, town_xy, axis, join_inset);
    return route_around_airports(
        edge, town_xy, rural_amplitude(edge, town_xy), 1.5, boxes, dirt_pad
    );
}

function connect_town_pair(
    a: number[], b: number[], boxes: AirportBox[], pad: number
): number[][] {
    return route_around_airports(
        a, b, rural_amplitude(a, b), 1.6, boxes, pad
    );
}

function main_side(point: number[], axis: string, offset: number, clear: number): number {
    const signed = signed_main(point, axis, offset);
    if (signed >= clear) {
        return 1;
    }
    if (signed <= -clear) {
        return -1;
    }
    return 0;
}

function highway_edge_from_hit(
    hit: number[], axis: string, offset: number, side: number, clear: number
): number[] {
    if (axis === "horizontal") {
        return [hit[0], offset + side * clear];
    }
    return [offset + side * clear, hit[1]];
}

function hit_on_main(
    a: number[], b: number[], axis: string, offset: number
): number[] {
    const sa = signed_main(a, axis, offset);
    const sb = signed_main(b, axis, offset);
    const denom = sb - sa;
    const t = Math.abs(denom) < 1e-6 ? 0 : (0 - sa) / denom;
    const tt = Math.max(0, Math.min(1, t));
    return [
        a[0] + (b[0] - a[0]) * tt,
        a[1] + (b[1] - a[1]) * tt,
    ];
}

function split_polyline_across_main(
    points: number[][], axis: string, offset: number, clear: number
): number[][][] {
    if (points.length < 2) {
        return [];
    }
    const parts: number[][][] = [];
    let current: number[][] = [];
    let side = 0;
    for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const here = main_side(p, axis, offset, clear);
        if (i === 0) {
            if (here !== 0) {
                current.push(copy_coord(p));
                side = here;
            }
            continue;
        }
        const prev = points[i - 1];
        const prev_side = main_side(prev, axis, offset, clear);
        if (here !== 0 && (side === 0 || here === side) && prev_side === here) {
            if (current.length === 0) {
                current.push(copy_coord(p));
                side = here;
            } else {
                current.push(copy_coord(p));
            }
            continue;
        }
        if (side !== 0 && here !== side) {
            const hit = hit_on_main(prev, p, axis, offset);
            current.push(highway_edge_from_hit(hit, axis, offset, side, clear));
            if (current.length >= 2 && polyline_length(current) >= 120) {
                parts.push(current);
            }
            current = [];
            if (here !== 0) {
                current.push(highway_edge_from_hit(hit, axis, offset, here, clear));
                current.push(copy_coord(p));
                side = here;
            } else {
                side = 0;
            }
            continue;
        }
        if (side === 0 && here !== 0) {
            const hit = hit_on_main(prev, p, axis, offset);
            current = [
                highway_edge_from_hit(hit, axis, offset, here, clear),
                copy_coord(p),
            ];
            side = here;
        }
    }
    if (current.length >= 2 && polyline_length(current) >= 120) {
        parts.push(current);
    }
    if (parts.length === 0) {
        return [points];
    }
    return parts;
}

function part_belongs_to_town(part: number[][], town: number[]): boolean {
    const start_d = math_2d.get_distance(part[0], town);
    const end_d = math_2d.get_distance(part[part.length - 1], town);
    return Math.min(start_d, end_d) < 900;
}

function add_split_rural_road(
    network: RoadNetwork, path: number[][], road_type: string,
    axis: string, offset: number, clear: number
): number[][][] {
    const parts = split_polyline_across_main(path, axis, offset, clear);
    const kept: number[][][] = [];
    for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        if (part.length < 2) {
            continue;
        }
        if (road_type === "country_track") {
            add_country_track(network, part, true);
        } else {
            add_dirt_road(network, part, false, false, true, true);
        }
        kept.push(part);
    }
    return kept;
}

function add_clipped_dirt_street(
    network: RoadNetwork, street: number[][],
    axis: string, offset: number, town: number[], clear: number,
    cap_start: boolean, cap_end: boolean,
    join_start: boolean, join_end: boolean
): number[][] {
    if (street.length < 2) {
        return [];
    }
    const clipped = clip_street_to_town_side(
        street, axis, offset, town, clear
    );
    if (clipped.points.length < 2 || polyline_length(clipped.points) < 180) {
        return [];
    }
    add_dirt_road(
        network, clipped.points,
        clipped.clip_start ? false : cap_start,
        clipped.clip_end ? false : cap_end,
        clipped.clip_start ? true : join_start,
        clipped.clip_end ? true : join_end
    );
    return clipped.points;
}

function local_street_axis(
    town: number[], connector: number[][] | null, axis: string
): number[] {
    let base = [1, 0];
    if (connector !== null && connector.length >= 2) {
        const heading = heading_unit(
            connector[connector.length - 2], connector[connector.length - 1]
        );
        base = [-heading[1], heading[0]];
    } else if (axis === "vertical") {
        base = [0, 1];
    }
    const jitter = random.uniform(-0.28, 0.28);
    return rotate_unit(base, jitter);
}

function make_town_street(
    town: number[], dir: number[], half_len: number,
    boxes: AirportBox[], pad: number
): number[][] {
    const start = [
        town[0] - dir[0] * half_len,
        town[1] - dir[1] * half_len,
    ];
    const end = [
        town[0] + dir[0] * half_len,
        town[1] + dir[1] * half_len,
    ];
    return route_around_airports(start, end, 90, 1.5, boxes, pad);
}

function make_branch_street(
    town: number[], dir: number[], length: number,
    boxes: AirportBox[], pad: number
): number[][] {
    const end = [
        town[0] + dir[0] * length,
        town[1] + dir[1] * length,
    ];
    return route_around_airports(town, end, 70, 1.4, boxes, pad);
}

function highway_stretch(
    town: number[], axis: string, offset: number, map_half: number
): number[][] {
    const join = closest_on_main(town[0], town[1], axis, offset, map_half);
    const reach = 2200;
    if (axis === "horizontal") {
        const x0 = Math.max(-map_half, join[0] - reach);
        const x1 = Math.min(map_half, join[0] + reach);
        return [[x0, offset], [x1, offset]];
    }
    const y0 = Math.max(-map_half, join[1] - reach);
    const y1 = Math.min(map_half, join[1] + reach);
    return [[offset, y0], [offset, y1]];
}

function pick_track_anchor(streets: number[][][], town: number[]): number[] {
    if (streets.length === 0) {
        return copy_coord(town);
    }
    const street = random.choice(streets);
    const length = polyline_length(street);
    if (length < 80) {
        return copy_coord(town);
    }
    const dist = random.uniform(length * 0.25, length * 0.8);
    return point_along(street, dist);
}

export function generate_road_network(
    towns: any[], map_half: number, airport_boxes: AirportBox[] = []
): RoadNetwork {
    const network: RoadNetwork = {
        segments: [],
        corridors: [],
        map_objects: [],
        main_axis: "horizontal",
        main_offset: 0,
        main_y: 0,
        map_half: map_half,
        streets: [],
        links: [],
    };

    const axis = choose_main_axis(towns);
    const offset = choose_main_offset(towns, airport_boxes, map_half, axis);
    network.main_axis = axis;
    network.main_offset = offset;
    network.main_y = axis === "horizontal" ? offset : 0;

    let main_start;
    let main_end;
    if (axis === "horizontal") {
        main_start = [-map_half, offset];
        main_end = [map_half, offset];
    } else {
        main_start = [offset, -map_half];
        main_end = [offset, map_half];
    }
    add_segment(network, main_start, main_end, "main_road");
    lay_straight_axis(network.map_objects, main_start, main_end, "main_road");

    const main_half = road_half_width(ROAD_TYPES["main_road"]);
    const dirt_half = road_half_width(ROAD_TYPES["dirt_road"]);
    const dirt_pad = road_corridor_half(ROAD_TYPES["dirt_road"]) + 90;
    const track_pad = road_corridor_half(ROAD_TYPES["country_track"]) + 90;
    const join_inset = main_half - 42;
    const street_clear = main_half + 36;

    const town_xy: number[][] = [];
    const town_streets: number[][][][] = [];
    const town_local: number[][][][] = [];
    const town_tracks: number[][][][] = [];
    const town_farms: number[][][] = [];
    const town_layout: string[] = [];
    const town_sides: string[] = [];
    const town_on_main: boolean[] = [];
    const town_connector: Array<number[][] | null> = [];
    const connected: boolean[] = [];

    for (let ti = 0; ti < towns.length; ti++) {
        const tx = towns[ti].world_coords[0];
        const ty = towns[ti].world_coords[1];
        town_xy.push([tx, ty]);
        town_streets.push([]);
        town_local.push([]);
        town_tracks.push([]);
        town_farms.push([]);
        town_layout.push(random.choice([
            "through", "t_junction", "crossroads", "cluster",
        ]));
        town_sides.push(random.choice(["both", "both", "left", "right"]));
        const on_main = dist_to_main(tx, ty, axis, offset) <= ON_MAIN_DIST;
        town_on_main.push(on_main);
        town_connector.push(null);
        connected.push(on_main);
        if (on_main) {
            network.links.push({ from: ti, to: -1, road_type: "main_road" });
        }
    }

    let remaining = 0;
    for (let ti = 0; ti < towns.length; ti++) {
        if (!connected[ti]) {
            remaining += 1;
        }
    }

    while (remaining > 0) {
        let best_i = -1;
        let best_j = -2;
        let best_d = Infinity;
        for (let i = 0; i < towns.length; i++) {
            if (connected[i]) {
                continue;
            }
            const d_main = dist_to_main(
                town_xy[i][0], town_xy[i][1], axis, offset
            );
            if (d_main < best_d) {
                best_d = d_main;
                best_i = i;
                best_j = -1;
            }
            for (let j = 0; j < towns.length; j++) {
                if (!connected[j] || i === j) {
                    continue;
                }
                const d_town = math_2d.get_distance(town_xy[i], town_xy[j]);
                if (d_town < best_d) {
                    best_d = d_town;
                    best_i = i;
                    best_j = j;
                }
            }
        }
        if (best_i < 0) {
            break;
        }

        let linked = false;
        if (best_j >= 0) {
            const path = connect_town_pair(
                town_xy[best_i], town_xy[best_j], airport_boxes, dirt_pad
            );
            if (path.length >= 2) {
                const parts = add_split_rural_road(
                    network, path, "dirt_road", axis, offset, street_clear
                );
                for (let pi = 0; pi < parts.length; pi++) {
                    if (part_belongs_to_town(parts[pi], town_xy[best_i])) {
                        town_streets[best_i].push(parts[pi]);
                    }
                    if (part_belongs_to_town(parts[pi], town_xy[best_j])) {
                        town_streets[best_j].push(parts[pi]);
                    }
                }
                if (parts.length > 0) {
                    town_connector[best_i] = parts[0];
                    for (let pi = 0; pi < parts.length; pi++) {
                        if (part_belongs_to_town(parts[pi], town_xy[best_i])) {
                            town_connector[best_i] = parts[pi];
                            break;
                        }
                    }
                }
                network.links.push({
                    from: best_i, to: best_j, road_type: "dirt_road",
                });
                linked = parts.length > 0;
            }
        }
        if (!linked) {
            const connector = connect_town_to_main(
                network, town_xy[best_i], axis, offset, map_half,
                airport_boxes, dirt_pad, join_inset
            );
            if (connector.length >= 2) {
                add_dirt_road(network, connector, false, false, true, true);
                town_streets[best_i].push(connector);
                town_connector[best_i] = connector;
                network.links.push({
                    from: best_i, to: -1, road_type: "dirt_road",
                });
                linked = true;
            }
        }
        if (!linked && best_j < 0) {
            for (let j = 0; j < towns.length && !linked; j++) {
                if (!connected[j] || j === best_i) {
                    continue;
                }
                const path = connect_town_pair(
                    town_xy[best_i], town_xy[j], airport_boxes, dirt_pad
                );
                if (path.length >= 2) {
                    const parts = add_split_rural_road(
                        network, path, "dirt_road", axis, offset, street_clear
                    );
                    for (let pi = 0; pi < parts.length; pi++) {
                        if (part_belongs_to_town(parts[pi], town_xy[best_i])) {
                            town_streets[best_i].push(parts[pi]);
                        }
                        if (part_belongs_to_town(parts[pi], town_xy[j])) {
                            town_streets[j].push(parts[pi]);
                        }
                    }
                    if (parts.length > 0) {
                        town_connector[best_i] = parts[0];
                        for (let pi = 0; pi < parts.length; pi++) {
                            if (part_belongs_to_town(
                                parts[pi], town_xy[best_i]
                            )) {
                                town_connector[best_i] = parts[pi];
                                break;
                            }
                        }
                    }
                    network.links.push({
                        from: best_i, to: j, road_type: "dirt_road",
                    });
                    linked = parts.length > 0;
                }
            }
        }
        connected[best_i] = true;
        remaining -= 1;
    }

    if (towns.length >= 2) {
        let extra = 0;
        if (towns.length >= 3) {
            if (random.random() < 0.58) {
                extra += 1;
            }
            if (random.random() < 0.22) {
                extra += 1;
            }
        } else if (random.random() < 0.42) {
            extra = 1;
        }
        const pairs: number[][] = [];
        for (let i = 0; i < towns.length; i++) {
            for (let j = i + 1; j < towns.length; j++) {
                if (!already_linked(network.links, i, j)) {
                    pairs.push([i, j]);
                }
            }
        }
        random.shuffle(pairs);
        for (let p = 0; p < pairs.length && extra > 0; p++) {
            const a = pairs[p][0];
            const b = pairs[p][1];
            const use_track = random.random() < 0.38;
            const pad = use_track ? track_pad : dirt_pad;
            const path = connect_town_pair(
                town_xy[a], town_xy[b], airport_boxes, pad
            );
            if (path.length < 2) {
                continue;
            }
            const parts = add_split_rural_road(
                network, path, use_track ? "country_track" : "dirt_road",
                axis, offset, street_clear
            );
            if (parts.length === 0) {
                continue;
            }
            for (let pi = 0; pi < parts.length; pi++) {
                if (part_belongs_to_town(parts[pi], town_xy[a])) {
                    town_streets[a].push(parts[pi]);
                    if (use_track) {
                        town_tracks[a].push(parts[pi]);
                    }
                }
                if (part_belongs_to_town(parts[pi], town_xy[b])) {
                    town_streets[b].push(parts[pi]);
                    if (use_track) {
                        town_tracks[b].push(parts[pi]);
                    }
                }
            }
            network.links.push({
                from: a, to: b,
                road_type: use_track ? "country_track" : "dirt_road",
            });
            extra -= 1;
        }
    }

    let maps_tracks = 0;
    for (let ti = 0; ti < towns.length; ti++) {
        const streets = town_streets[ti];
        const tracks = town_tracks[ti];
        const farms = town_farms[ti];
        const layout = town_layout[ti];
        const sides = town_sides[ti];
        const on_main = town_on_main[ti];
        const connector = town_connector[ti];
        const xy = town_xy[ti];

        const street_dir = local_street_axis(xy, connector, axis);
        const perp = [-street_dir[1], street_dir[0]];
        let half_len = random.uniform(1250, 1850);
        if (layout === "cluster") {
            half_len = random.uniform(720, 1150);
        }
        let through = make_town_street(
            xy, street_dir, half_len, airport_boxes, dirt_pad
        );
        if (through.length < 2) {
            through = make_town_street(
                xy, street_dir, 640, airport_boxes, dirt_pad
            );
        }
        const clipped_through = add_clipped_dirt_street(
            network, through, axis, offset, xy, street_clear,
            true, true, false, false
        );
        if (clipped_through.length >= 2) {
            streets.push(clipped_through);
            town_local[ti].push(clipped_through);
        }

        if (layout === "t_junction" || layout === "crossroads") {
            const branch_len = random.uniform(780, 1450);
            const side = random.choice([-1, 1]);
            const branch_dir = [perp[0] * side, perp[1] * side];
            if (layout === "crossroads") {
                const cross = make_town_street(
                    xy, perp, branch_len, airport_boxes, dirt_pad
                );
                const clipped_cross = add_clipped_dirt_street(
                    network, cross, axis, offset, xy, street_clear,
                    true, true, false, false
                );
                if (clipped_cross.length >= 2) {
                    streets.push(clipped_cross);
                    town_local[ti].push(clipped_cross);
                }
            } else {
                const branch = make_branch_street(
                    xy, branch_dir, branch_len, airport_boxes, dirt_pad
                );
                const clipped_branch = add_clipped_dirt_street(
                    network, branch, axis, offset, xy, street_clear,
                    false, true, true, false
                );
                if (clipped_branch.length >= 2) {
                    streets.push(clipped_branch);
                    town_local[ti].push(clipped_branch);
                }
            }
        }

        if (on_main && dist_to_main(xy[0], xy[1], axis, offset) > 80) {
            const stub = connect_town_to_main(
                network, xy, axis, offset, map_half,
                airport_boxes, dirt_pad, join_inset
            );
            if (stub.length >= 2) {
                add_dirt_road(network, stub, false, false, true, true);
                streets.push(stub);
            }
        }

        if (streets.length === 0) {
            const fallback = make_town_street(
                xy, street_dir, 520, airport_boxes, dirt_pad
            );
            const clipped_fallback = add_clipped_dirt_street(
                network, fallback, axis, offset, xy, street_clear,
                true, true, false, false
            );
            if (clipped_fallback.length >= 2) {
                streets.push(clipped_fallback);
                town_local[ti].push(clipped_fallback);
            }
        }

        const track_count = random.random() < 0.14 ? 0 : random.randint(1, 2);
        const cardinals = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        random.shuffle(cardinals);
        for (let k = 0; k < track_count; k++) {
            let placed = false;
            for (let d = 0; d < cardinals.length && !placed; d++) {
                const dir = cardinals[(k + d) % cardinals.length];
                const anchor = pick_track_anchor(streets, xy);
                const start = [
                    anchor[0] + dir[0] * (dirt_half - 28),
                    anchor[1] + dir[1] * (dirt_half - 28),
                ];
                const length = random.uniform(520, 1480);
                const end = [
                    start[0] + dir[0] * length + random.uniform(-80, 80),
                    start[1] + dir[1] * length + random.uniform(-80, 80),
                ];
                let track = route_around_airports(
                    start, end, 70, 1.4, airport_boxes, track_pad
                );
                if (track.length < 2 || polyline_hits_airports(
                    track, airport_boxes, track_pad
                )) {
                    continue;
                }
                const clipped_track = clip_street_to_town_side(
                    track, axis, offset, xy, street_clear
                );
                if (clipped_track.points.length < 2
                    || polyline_length(clipped_track.points) < 180) {
                    continue;
                }
                track = clipped_track.points;
                add_country_track(network, track, clipped_track.clip_end);
                tracks.push(track);
                maps_tracks += 1;
                if (length > 760 && random.random() < 0.5) {
                    const tip = track[track.length - 1];
                    farms.push([
                        tip[0] + dir[0] * 180 + random.uniform(-40, 40),
                        tip[1] + dir[1] * 180 + random.uniform(-40, 40),
                    ]);
                }
                placed = true;
            }
        }

        network.streets.push({
            town_x: xy[0],
            town_y: xy[1],
            streets: streets,
            local_streets: town_local[ti],
            tracks: tracks,
            farms: farms,
            highway: on_main
                ? highway_stretch(xy, axis, offset, map_half)
                : [],
            on_main: on_main,
            layout: layout,
            sides: sides,
        });
    }

    if (maps_tracks === 0 && towns.length > 0) {
        const ti = random.randint(0, towns.length - 1);
        const xy = town_xy[ti];
        const streets = town_streets[ti];
        const cardinals = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        random.shuffle(cardinals);
        for (let d = 0; d < cardinals.length; d++) {
            const dir = cardinals[d];
            const anchor = pick_track_anchor(streets, xy);
            const start = [
                anchor[0] + dir[0] * (dirt_half - 28),
                anchor[1] + dir[1] * (dirt_half - 28),
            ];
            const length = random.uniform(640, 1280);
            const end = [
                start[0] + dir[0] * length,
                start[1] + dir[1] * length,
            ];
            const track = route_around_airports(
                start, end, 70, 1.4, airport_boxes, track_pad
            );
            if (track.length < 2) {
                continue;
            }
            add_country_track(network, track);
            town_tracks[ti].push(track);
            network.streets[ti].tracks = town_tracks[ti];
            break;
        }
    }

    return network;
}

export function point_hits_corridors(
    x: number, y: number, corridors: RoadCorridor[], extra: number = 0
): boolean {
    for (let i = 0; i < corridors.length; i++) {
        if (point_in_corridor(x, y, corridors[i], extra)) {
            return true;
        }
    }
    return false;
}

export function sample_polyline(points: number[][], spacing: number): number[][] {
    const length = polyline_length(points);
    const samples = [];
    if (length < 1) {
        return samples;
    }
    for (let d = spacing; d < length - spacing * 0.4; d += spacing) {
        const p = point_along(points, d);
        const tan = tangent_along(points, d);
        samples.push([p[0], p[1], tan[0], tan[1]]);
    }
    return samples;
}
