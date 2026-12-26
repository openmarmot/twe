/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : road graph used by map generation. main_road stays straight;
 * dirt_road and country_track use gentle polylines. towns keep their
 * scattered (x, y) and connect to the highway with dirt roads.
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
    tracks: number[][][];
    farms: number[][];
    highway: number[][];
    on_main: boolean;
    layout: string;
    sides: string;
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

function choose_main_axis(towns: any[]): string {
    if (towns.length <= 1) {
        return random.choice(["horizontal", "vertical"]);
    }
    let min_x = towns[0].world_coords[0];
    let max_x = min_x;
    let min_y = towns[0].world_coords[1];
    let max_y = min_y;
    for (let i = 1; i < towns.length; i++) {
        const x = towns[i].world_coords[0];
        const y = towns[i].world_coords[1];
        if (x < min_x) {
            min_x = x;
        }
        if (x > max_x) {
            max_x = x;
        }
        if (y < min_y) {
            min_y = y;
        }
        if (y > max_y) {
            max_y = y;
        }
    }
    const span_x = max_x - min_x;
    const span_y = max_y - min_y;
    if (Math.abs(span_x - span_y) < 900 && random.random() < 0.45) {
        return random.choice(["horizontal", "vertical"]);
    }
    if (span_y > span_x) {
        return "vertical";
    }
    return "horizontal";
}

function choose_main_offset(
    towns: any[], boxes: AirportBox[], map_half: number, axis: string
): number {
    let offset = 0;
    if (towns.length === 1) {
        const town = towns[0].world_coords;
        const base = axis === "horizontal" ? town[1] : town[0];
        if (random.random() < 0.55) {
            offset = base;
        } else {
            offset = base + random.choice([-1, 1]) * random.uniform(700, 1800);
        }
    } else if (towns.length > 1) {
        let sum = 0;
        for (let i = 0; i < towns.length; i++) {
            sum += axis === "horizontal"
                ? towns[i].world_coords[1]
                : towns[i].world_coords[0];
        }
        offset = sum / towns.length;
    }
    const pad = road_corridor_half(ROAD_TYPES["main_road"]) + 160;
    for (let pass = 0; pass < 10; pass++) {
        let moved = false;
        for (let i = 0; i < boxes.length; i++) {
            const box = boxes[i];
            const lo = axis === "horizontal" ? box.min_y : box.min_x;
            const hi = axis === "horizontal" ? box.max_y : box.max_x;
            if (offset >= lo - pad && offset <= hi + pad) {
                const up = lo - pad - 40;
                const down = hi + pad + 40;
                if (Math.abs(offset - up) <= Math.abs(down - offset)) {
                    offset = up;
                } else {
                    offset = down;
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
    network: RoadNetwork, points: number[][]
): void {
    if (points.length < 2) {
        return;
    }
    add_polyline_segments(network, points, "country_track");
    lay_polyline(
        network.map_objects, points, "country_track",
        false, true, true, false
    );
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

    for (let ti = 0; ti < towns.length; ti++) {
        const town = towns[ti];
        const tx = town.world_coords[0];
        const ty = town.world_coords[1];
        const town_xy = [tx, ty];
        const streets: number[][][] = [];
        const tracks: number[][][] = [];
        const farms: number[][] = [];
        const layout = random.choice([
            "through", "t_junction", "crossroads", "cluster",
        ]);
        const sides = random.choice(["both", "both", "left", "right"]);
        const on_main = dist_to_main(tx, ty, axis, offset) <= ON_MAIN_DIST;
        let connector: number[][] | null = null;

        if (!on_main) {
            let join = closest_on_main(tx, ty, axis, offset, map_half);
            join = slide_join_along_main(
                join, axis, airport_boxes, dirt_pad + 40, map_half
            );
            const edge = offset_from_main_edge(join, town_xy, axis, join_inset);
            connector = route_around_airports(
                edge, town_xy, 140, 1.5, airport_boxes, dirt_pad
            );
            if (connector.length >= 2) {
                add_dirt_road(network, connector, false, false, true, true);
                streets.push(connector);
            }
        }

        const street_dir = local_street_axis(town_xy, connector, axis);
        const perp = [-street_dir[1], street_dir[0]];
        let half_len = random.uniform(1250, 1850);
        if (layout === "cluster") {
            half_len = random.uniform(720, 1150);
        }
        let through = make_town_street(
            town_xy, street_dir, half_len, airport_boxes, dirt_pad
        );
        if (through.length < 2) {
            through = make_town_street(
                town_xy, street_dir, 640, airport_boxes, dirt_pad
            );
        }
        if (through.length >= 2) {
            add_dirt_road(
                network, through, true, true, false, false
            );
            streets.push(through);
        }

        if (layout === "t_junction" || layout === "crossroads") {
            const branch_len = random.uniform(780, 1450);
            const side = random.choice([-1, 1]);
            const branch_dir = [perp[0] * side, perp[1] * side];
            if (layout === "crossroads") {
                const cross = make_town_street(
                    town_xy, perp, branch_len, airport_boxes, dirt_pad
                );
                if (cross.length >= 2) {
                    add_dirt_road(network, cross, true, true, false, false);
                    streets.push(cross);
                }
            } else {
                const branch = make_branch_street(
                    town_xy, branch_dir, branch_len, airport_boxes, dirt_pad
                );
                if (branch.length >= 2) {
                    add_dirt_road(network, branch, false, true, true, false);
                    streets.push(branch);
                }
            }
        }

        if (on_main && dist_to_main(tx, ty, axis, offset) > 80) {
            let join = closest_on_main(tx, ty, axis, offset, map_half);
            join = slide_join_along_main(
                join, axis, airport_boxes, dirt_pad + 40, map_half
            );
            const edge = offset_from_main_edge(join, town_xy, axis, join_inset);
            const stub = route_around_airports(
                edge, town_xy, 60, 1.2, airport_boxes, dirt_pad
            );
            if (stub.length >= 2) {
                add_dirt_road(network, stub, false, false, true, true);
                streets.push(stub);
            }
        }

        if (streets.length === 0) {
            const fallback = make_town_street(
                town_xy, street_dir, 520, airport_boxes, dirt_pad
            );
            if (fallback.length >= 2) {
                add_dirt_road(network, fallback, true, true, false, false);
                streets.push(fallback);
            }
        }

        const track_count = random.randint(0, 2);
        const cardinals = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        random.shuffle(cardinals);
        for (let k = 0; k < track_count; k++) {
            let placed = false;
            for (let d = 0; d < cardinals.length && !placed; d++) {
                const dir = cardinals[(k + d) % cardinals.length];
                const anchor = pick_track_anchor(streets, town_xy);
                const start = [
                    anchor[0] + dir[0] * (dirt_half - 28),
                    anchor[1] + dir[1] * (dirt_half - 28),
                ];
                const length = random.uniform(520, 1480);
                const end = [
                    start[0] + dir[0] * length + random.uniform(-80, 80),
                    start[1] + dir[1] * length + random.uniform(-80, 80),
                ];
                const track = route_around_airports(
                    start, end, 70, 1.4, airport_boxes, track_pad
                );
                if (track.length < 2 || polyline_hits_airports(
                    track, airport_boxes, track_pad
                )) {
                    continue;
                }
                add_country_track(network, track);
                tracks.push(track);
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
            town_x: tx,
            town_y: ty,
            streets: streets,
            tracks: tracks,
            farms: farms,
            highway: on_main
                ? highway_stretch(town_xy, axis, offset, map_half)
                : [],
            on_main: on_main,
            layout: layout,
            sides: sides,
        });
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
