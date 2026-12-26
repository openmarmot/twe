/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : road graph used by map generation. main_road stays straight;
 * dirt_road and country_track use gentle polylines.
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
    north: number[][];
    south: number[][];
    track: number[][];
};

export type RoadNetwork = {
    segments: RoadSegment[];
    corridors: RoadCorridor[];
    map_objects: MapObject[];
    main_y: number;
    map_half: number;
    streets: TownStreet[];
};

const TILE_STEP = 210;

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

function box_hits_point(box: AirportBox, x: number, y: number, pad: number): boolean {
    return x >= box.min_x - pad && x <= box.max_x + pad
        && y >= box.min_y - pad && y <= box.max_y + pad;
}

function polyline_hits_airports(
    points: number[][], boxes: AirportBox[], pad: number
): boolean {
    for (let i = 0; i < points.length; i++) {
        for (let b = 0; b < boxes.length; b++) {
            if (box_hits_point(boxes[b], points[i][0], points[i][1], pad)) {
                return true;
            }
        }
    }
    return false;
}

function choose_main_y(towns: any[], boxes: AirportBox[], map_half: number): number {
    let main_y = 0;
    if (towns.length > 0) {
        let y_sum = 0;
        for (let i = 0; i < towns.length; i++) {
            y_sum += towns[i].world_coords[1];
        }
        main_y = y_sum / towns.length;
    }
    const pad = road_corridor_half(ROAD_TYPES["main_road"]) + 80;
    for (let pass = 0; pass < 8; pass++) {
        let moved = false;
        for (let i = 0; i < boxes.length; i++) {
            const box = boxes[i];
            if (main_y >= box.min_y - pad && main_y <= box.max_y + pad) {
                const up = box.min_y - pad - 40;
                const down = box.max_y + pad + 40;
                if (Math.abs(main_y - up) <= Math.abs(down - main_y)) {
                    main_y = up;
                } else {
                    main_y = down;
                }
                if (main_y > map_half - 200) {
                    main_y = map_half - 200;
                }
                if (main_y < -map_half + 200) {
                    main_y = -map_half + 200;
                }
                moved = true;
            }
        }
        if (!moved) {
            break;
        }
    }
    return main_y;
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
    return [copy_coord(start), copy_coord(end)];
}

export function generate_road_network(
    towns: any[], map_half: number, airport_boxes: AirportBox[] = []
): RoadNetwork {
    const network: RoadNetwork = {
        segments: [],
        corridors: [],
        map_objects: [],
        main_y: 0,
        map_half: map_half,
        streets: [],
    };

    const main_y = choose_main_y(towns, airport_boxes, map_half);
    network.main_y = main_y;
    add_segment(
        network,
        [-map_half, main_y],
        [map_half, main_y],
        "main_road"
    );
    lay_straight_axis(
        network.map_objects,
        [-map_half, main_y],
        [map_half, main_y],
        "main_road"
    );

    const street_half = 1500;
    const main_half = road_half_width(ROAD_TYPES["main_road"]);
    const dirt_half = road_half_width(ROAD_TYPES["dirt_road"]);
    const dirt_pad = road_corridor_half(ROAD_TYPES["dirt_road"]);
    const track_pad = road_corridor_half(ROAD_TYPES["country_track"]);

    for (let ti = 0; ti < towns.length; ti++) {
        const town = towns[ti];
        let tx = town.world_coords[0];
        town.world_coords = [tx, main_y];
        for (let b = 0; b < airport_boxes.length; b++) {
            if (box_hits_point(airport_boxes[b], tx, main_y, 900)) {
                tx = airport_boxes[b].max_x + 1200;
                town.world_coords = [tx, main_y];
            }
        }

        const north = safe_curve(
            [tx, main_y - street_half],
            [tx, main_y - main_half + 42],
            110,
            1.6,
            airport_boxes,
            dirt_pad
        );
        const south = safe_curve(
            [tx, main_y + main_half - 42],
            [tx, main_y + street_half],
            110,
            1.6,
            airport_boxes,
            dirt_pad
        );
        add_polyline_segments(network, north, "dirt_road");
        add_polyline_segments(network, south, "dirt_road");
        lay_polyline(network.map_objects, north, "dirt_road", true, false, false, true);
        lay_polyline(network.map_objects, south, "dirt_road", false, true, true, false);

        const track_anchor = point_along(south, Math.min(780, polyline_length(south) * 0.55));
        const track_start = [track_anchor[0] + dirt_half - 28, track_anchor[1]];
        const track_end = [track_start[0] + 860, track_start[1] + random.uniform(-90, 90)];
        const track = safe_curve(track_start, track_end, 70, 1.4, airport_boxes, track_pad);
        add_polyline_segments(network, track, "country_track");
        lay_polyline(network.map_objects, track, "country_track", false, true, true, false);

        network.streets.push({
            town_x: tx,
            town_y: main_y,
            north: north,
            south: south,
            track: track,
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
