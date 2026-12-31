/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : rectangular Eastern Front farm plots, windbreaks, fences, and
 * haystacks. Fields stay off roads, buildings, and airport runways.
 */

import * as random from "../ts_compat/random.js";

import { MapObject } from "./map_object.js";
import {
    FENCE_LENGTH,
    FIELD_OPAQUE_HALF,
    FIELD_TILE_STEP,
} from "./farm_identities.js";
import { point_hits_corridors } from "./road_network.js";
import type { AirportBox } from "./road_network.js";
import {
    building_half_extent,
    rotated_rect_corners,
} from "./road_types.js";

export type FieldPlot = {
    cx: number;
    cy: number;
    rotation: number;
    half_w: number;
    half_h: number;
    identity: string;
    road_facing: number;
};

const WINDBREAK_TREES = [
    "betula_pendula",
    "populus_tremula",
    "pinus_sylvestris",
    "picea_abies",
    "abies_alba",
];

const BUILDING_IDS = [
    "hangar",
    "wooden_cottage",
    "village_house",
    "barn",
    "townhouse_l",
    "village_church",
    "ruined_house",
    "factory_hall",
    "machine_shop",
    "freight_depot",
    "grain_mill",
    "ruined_factory",
    "hangar_camo",
    "field_hangar_wooden",
    "tent_hangar",
    "wooden_barracks_hut",
    "flight_control_hut",
    "control_building_brick",
    "turf_dugout",
    "soviet_log_shelter",
];

function is_building_identity(identity: any): boolean {
    return BUILDING_IDS.indexOf(identity) !== -1;
}

function sat_overlap(a: number[][], b: number[][]): boolean {
    const polys = [a, b];
    for (let p = 0; p < polys.length; p++) {
        const poly = polys[p];
        for (let i = 0; i < poly.length; i++) {
            const j = (i + 1) % poly.length;
            const ex = poly[j][0] - poly[i][0];
            const ey = poly[j][1] - poly[i][1];
            const ax = -ey;
            const ay = ex;
            let amin = Infinity;
            let amax = -Infinity;
            let bmin = Infinity;
            let bmax = -Infinity;
            for (let k = 0; k < a.length; k++) {
                const pa = a[k][0] * ax + a[k][1] * ay;
                if (pa < amin) {
                    amin = pa;
                }
                if (pa > amax) {
                    amax = pa;
                }
            }
            for (let k = 0; k < b.length; k++) {
                const pb = b[k][0] * ax + b[k][1] * ay;
                if (pb < bmin) {
                    bmin = pb;
                }
                if (pb > bmax) {
                    bmax = pb;
                }
            }
            if (amax < bmin || bmax < amin) {
                return false;
            }
        }
    }
    return true;
}

export function rotated_rect_corners_wh(
    cx: number, cy: number, rotation: number, half_w: number, half_h: number
): number[][] {
    const rad = rotation * Math.PI / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const locals = [
        [-half_w, -half_h], [half_w, -half_h], [half_w, half_h], [-half_w, half_h],
    ];
    const corners = [];
    for (let i = 0; i < locals.length; i++) {
        const ox = locals[i][0];
        const oy = locals[i][1];
        const wx = ox * s + oy * c;
        const wy = ox * c - oy * s;
        corners.push([cx + wx, cy + wy]);
    }
    return corners;
}

function local_to_world(
    cx: number, cy: number, rotation: number, lx: number, ly: number
): number[] {
    const rad = rotation * Math.PI / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return [cx + lx * s + ly * c, cy + lx * c - ly * s];
}

function corridor_corners(corridor: any): number[][] {
    const half = corridor.corridor_half;
    const dx = corridor.end[0] - corridor.start[0];
    const dy = corridor.end[1] - corridor.start[1];
    const len = Math.sqrt(dx * dx + dy * dy);
    let ux = 1;
    let uy = 0;
    if (len > 1e-6) {
        ux = dx / len;
        uy = dy / len;
    }
    const px = -uy;
    const py = ux;
    return [
        [corridor.start[0] + px * half, corridor.start[1] + py * half],
        [corridor.end[0] + px * half, corridor.end[1] + py * half],
        [corridor.end[0] - px * half, corridor.end[1] - py * half],
        [corridor.start[0] - px * half, corridor.start[1] - py * half],
    ];
}

export function rect_overlaps_any_corridor(
    corners: number[][], corridors: any[]
): boolean {
    for (let i = 0; i < corridors.length; i++) {
        if (sat_overlap(corners, corridor_corners(corridors[i]))) {
            return true;
        }
    }
    return false;
}

function point_in_box(x: number, y: number, box: AirportBox, pad: number): boolean {
    return x >= box.min_x - pad && x <= box.max_x + pad
        && y >= box.min_y - pad && y <= box.max_y + pad;
}

function rect_hits_airport(corners: number[][], boxes: AirportBox[], pad: number): boolean {
    for (let i = 0; i < corners.length; i++) {
        for (let b = 0; b < boxes.length; b++) {
            if (point_in_box(corners[i][0], corners[i][1], boxes[b], pad)) {
                return true;
            }
        }
    }
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < corners.length; i++) {
        cx += corners[i][0];
        cy += corners[i][1];
    }
    cx /= corners.length;
    cy /= corners.length;
    for (let b = 0; b < boxes.length; b++) {
        if (point_in_box(cx, cy, boxes[b], pad)) {
            return true;
        }
    }
    return false;
}

function collect_airport_boxes(map_objects: any[]): AirportBox[] {
    const boxes: AirportBox[] = [];
    const airports = [];
    for (let i = 0; i < map_objects.length; i++) {
        if (map_objects[i].world_builder_identity === "world_area_airport") {
            airports.push(map_objects[i]);
        }
    }
    for (let ai = 0; ai < airports.length; ai++) {
        const origin = airports[ai].world_coords;
        let min_x = origin[0];
        let min_y = origin[1];
        let max_x = origin[0];
        let max_y = origin[1];
        for (let i = 0; i < map_objects.length; i++) {
            const obj = map_objects[i];
            const id = obj.world_builder_identity;
            if (id !== "concrete_square" && id !== "hangar") {
                continue;
            }
            const dx = obj.world_coords[0] - origin[0];
            const dy = obj.world_coords[1] - origin[1];
            if (dx * dx + dy * dy > 12000 * 12000) {
                continue;
            }
            const pad = id === "hangar" ? 420 : 50;
            min_x = Math.min(min_x, obj.world_coords[0] - pad);
            min_y = Math.min(min_y, obj.world_coords[1] - pad);
            max_x = Math.max(max_x, obj.world_coords[0] + pad);
            max_y = Math.max(max_y, obj.world_coords[1] + pad);
        }
        boxes.push({ min_x: min_x, min_y: min_y, max_x: max_x, max_y: max_y });
    }
    return boxes;
}

function building_corners(building: any): number[][] {
    const half = building_half_extent(building.world_builder_identity);
    const rot = Number(building.rotation !== undefined
        ? building.rotation : building.rotation_angle);
    return rotated_rect_corners(
        building.world_coords[0], building.world_coords[1], rot, half
    );
}

function plot_hits_buildings(corners: number[][], buildings: any[]): boolean {
    for (let i = 0; i < buildings.length; i++) {
        if (sat_overlap(corners, building_corners(buildings[i]))) {
            return true;
        }
    }
    return false;
}

function plot_hits_plots(corners: number[][], plots: FieldPlot[]): boolean {
    for (let i = 0; i < plots.length; i++) {
        const other = rotated_rect_corners_wh(
            plots[i].cx, plots[i].cy, plots[i].rotation,
            plots[i].half_w + 40, plots[i].half_h + 40
        );
        if (sat_overlap(corners, other)) {
            return true;
        }
    }
    return false;
}

function plot_in_bounds(corners: number[][], half: number): boolean {
    for (let i = 0; i < corners.length; i++) {
        if (Math.abs(corners[i][0]) > half - 80 || Math.abs(corners[i][1]) > half - 80) {
            return false;
        }
    }
    return true;
}

function plot_clear(
    plot: FieldPlot, corridors: any[], buildings: any[],
    plots: FieldPlot[], boxes: AirportBox[], world_half: number
): boolean {
    const corners = rotated_rect_corners_wh(
        plot.cx, plot.cy, plot.rotation, plot.half_w, plot.half_h
    );
    if (!plot_in_bounds(corners, world_half)) {
        return false;
    }
    if (rect_overlaps_any_corridor(corners, corridors)) {
        return false;
    }
    if (plot_hits_buildings(corners, buildings)) {
        return false;
    }
    if (plot_hits_plots(corners, plots)) {
        return false;
    }
    if (rect_hits_airport(corners, boxes, 80)) {
        return false;
    }
    return true;
}

function pick_field_identity(force_stubble: boolean): string {
    if (force_stubble) {
        return "field_stubble";
    }
    return random.choices(
        ["field_plowed", "field_stubble", "field_pasture"],
        [0.34, 0.36, 0.30],
    )[0];
}

function make_plot(
    cx: number, cy: number, rotation: number, nx: number, ny: number,
    identity: string, road_facing: number
): FieldPlot {
    const half_w = ((nx - 1) * FIELD_TILE_STEP + FIELD_OPAQUE_HALF * 2) / 2;
    const half_h = ((ny - 1) * FIELD_TILE_STEP + FIELD_OPAQUE_HALF * 2) / 2;
    return {
        cx: cx,
        cy: cy,
        rotation: rotation,
        half_w: half_w,
        half_h: half_h,
        identity: identity,
        road_facing: road_facing,
    };
}

function tile_plot(plot: FieldPlot): any[] {
    const tiles = [];
    const span_w = plot.half_w * 2;
    const span_h = plot.half_h * 2;
    const nx = Math.max(1, Math.round((span_w - FIELD_OPAQUE_HALF * 2) / FIELD_TILE_STEP) + 1);
    const ny = Math.max(1, Math.round((span_h - FIELD_OPAQUE_HALF * 2) / FIELD_TILE_STEP) + 1);
    const origin_x = -((nx - 1) * FIELD_TILE_STEP) / 2;
    const origin_y = -((ny - 1) * FIELD_TILE_STEP) / 2;
    for (let iy = 0; iy < ny; iy++) {
        for (let ix = 0; ix < nx; ix++) {
            const lx = origin_x + ix * FIELD_TILE_STEP;
            const ly = origin_y + iy * FIELD_TILE_STEP;
            const world = local_to_world(plot.cx, plot.cy, plot.rotation, lx, ly);
            tiles.push(new MapObject(
                plot.identity, plot.identity, world, plot.rotation, []
            ));
        }
    }
    return tiles;
}

function edge_point(plot: FieldPlot, edge: number, t: number, outset: number): number[] {
    let lx = 0;
    let ly = 0;
    if (edge === 0) {
        lx = -plot.half_w + t * plot.half_w * 2;
        ly = -plot.half_h - outset;
    } else if (edge === 1) {
        lx = plot.half_w + outset;
        ly = -plot.half_h + t * plot.half_h * 2;
    } else if (edge === 2) {
        lx = plot.half_w - t * plot.half_w * 2;
        ly = plot.half_h + outset;
    } else {
        lx = -plot.half_w - outset;
        ly = plot.half_h - t * plot.half_h * 2;
    }
    return local_to_world(plot.cx, plot.cy, plot.rotation, lx, ly);
}

export function wooden_fence_world_axis(rotation: number): number[] {
    // wooden_fence.png is FENCE_LENGTH x FENCE_WIDTH with the rail along +X
    // at rotation 0. pygame.transform.rotozoom(+angle) rotates CCW in y-down
    // world space, matching graphics_2d_pygame.reset_pygame_image.
    const rad = rotation * Math.PI / 180;
    return [Math.cos(rad), -Math.sin(rad)];
}

export function field_edge_world_axis(plot_rotation: number, edge: number): number[] {
    const dummy: FieldPlot = {
        cx: 0,
        cy: 0,
        rotation: plot_rotation,
        half_w: 100,
        half_h: 80,
        identity: "field_stubble",
        road_facing: edge,
    };
    const a = edge_point(dummy, edge, 0, 0);
    const b = edge_point(dummy, edge, 1, 0);
    return [b[0] - a[0], b[1] - a[1]];
}

export function wooden_fence_rotation_for_edge(
    plot_rotation: number, edge: number
): number {
    // Edges 0/2 run along local X. local_to_world maps local X onto world Y
    // at plot rotation 0, so those edges are vertical and need +90 so the
    // horizontal fence sprite follows the edge. Edges 1/3 run along local Y,
    // which is world X at plot rotation 0, so the sprite stays at plot rotation.
    if (edge === 0 || edge === 2) {
        return plot_rotation + 90;
    }
    return plot_rotation;
}

function edge_rotation(plot: FieldPlot, edge: number): number {
    return wooden_fence_rotation_for_edge(plot.rotation, edge);
}

function prop_clear(
    x: number, y: number, corridors: any[], buildings: any[],
    boxes: AirportBox[], extra: number
): boolean {
    if (point_hits_corridors(x, y, corridors, extra)) {
        return false;
    }
    for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        const half = building_half_extent(b.world_builder_identity) + extra;
        const dx = x - b.world_coords[0];
        const dy = y - b.world_coords[1];
        if (dx * dx + dy * dy < half * half) {
            return false;
        }
    }
    for (let i = 0; i < boxes.length; i++) {
        if (point_in_box(x, y, boxes[i], extra + 40)) {
            return false;
        }
    }
    return true;
}

function add_windbreak(
    plot: FieldPlot, objects: any[], corridors: any[],
    buildings: any[], boxes: AirportBox[]
): void {
    const edges = [0, 1, 2, 3];
    random.shuffle(edges);
    const count = random.randint(1, 2);
    for (let e = 0; e < count; e++) {
        const edge = edges[e];
        const length = (edge === 0 || edge === 2) ? plot.half_w * 2 : plot.half_h * 2;
        const spacing = random.uniform(108, 138);
        const n = Math.max(3, Math.floor(length / spacing));
        for (let i = 0; i < n; i++) {
            const t = (i + 0.5) / n;
            const p = edge_point(plot, edge, t, random.uniform(36, 58));
            if (!prop_clear(p[0], p[1], corridors, buildings, boxes, 48)) {
                continue;
            }
            const identity = random.choice(WINDBREAK_TREES);
            objects.push(new MapObject(
                identity, identity, p, random.randint(0, 359), []
            ));
        }
    }
}

function add_fences(
    plot: FieldPlot, objects: any[], corridors: any[],
    buildings: any[], boxes: AirportBox[]
): void {
    if (random.random() < 0.22) {
        return;
    }
    const edge = plot.road_facing >= 0 ? plot.road_facing : random.randint(0, 3);
    const length = (edge === 0 || edge === 2) ? plot.half_w * 2 : plot.half_h * 2;
    const n = Math.max(2, Math.ceil(length / FENCE_LENGTH));
    const rot = edge_rotation(plot, edge);
    for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const p = edge_point(plot, edge, t, 18);
        if (!prop_clear(p[0], p[1], corridors, buildings, boxes, 22)) {
            continue;
        }
        objects.push(new MapObject("wooden_fence", "wooden fence", p, rot, []));
    }
}

function add_haystacks(
    plot: FieldPlot, objects: any[], corridors: any[],
    buildings: any[], boxes: AirportBox[]
): void {
    if (plot.identity !== "field_stubble") {
        return;
    }
    const count = random.randint(2, 5);
    let placed = 0;
    let attempts = 0;
    while (placed < count && attempts < count * 12) {
        attempts += 1;
        const lx = random.uniform(-plot.half_w + 90, plot.half_w - 90);
        const ly = random.uniform(-plot.half_h + 90, plot.half_h - 90);
        const p = local_to_world(plot.cx, plot.cy, plot.rotation, lx, ly);
        if (!prop_clear(p[0], p[1], corridors, buildings, boxes, 28)) {
            continue;
        }
        objects.push(new MapObject(
            "haystack", "haystack", p, random.randint(0, 359), []
        ));
        placed += 1;
    }
}

function try_add_plot(
    plot: FieldPlot, plots: FieldPlot[], objects: any[],
    corridors: any[], buildings: any[], boxes: AirportBox[], world_half: number
): boolean {
    if (!plot_clear(plot, corridors, buildings, plots, boxes, world_half)) {
        return false;
    }
    plots.push(plot);
    const tiles = tile_plot(plot);
    for (let i = 0; i < tiles.length; i++) {
        objects.push(tiles[i]);
    }
    add_windbreak(plot, objects, corridors, buildings, boxes);
    add_fences(plot, objects, corridors, buildings, boxes);
    add_haystacks(plot, objects, corridors, buildings, boxes);
    return true;
}

function roadside_candidates(map_objects: any[]): any[] {
    const roads = [];
    for (let i = 0; i < map_objects.length; i++) {
        const obj = map_objects[i];
        const id = obj.world_builder_identity;
        if (id === "dirt_road" || id === "country_track") {
            roads.push(obj);
        }
    }
    return roads;
}

export function generate_farm_fields(
    map_objects: any[], world_size: number, corridors: any[] = []
): any[] {
    const objects = [];
    const plots: FieldPlot[] = [];
    const buildings = [];
    for (let i = 0; i < map_objects.length; i++) {
        if (is_building_identity(map_objects[i].world_builder_identity)) {
            buildings.push(map_objects[i]);
        }
    }
    const boxes = collect_airport_boxes(map_objects);
    const world_half = world_size;
    const roads = roadside_candidates(map_objects);
    random.shuffle(roads);

    let stubble_needed = true;
    const roadside_target = random.randint(8, 16);
    for (let i = 0; i < roads.length && plots.length < roadside_target; i++) {
        if (random.random() < 0.55) {
            continue;
        }
        const road = roads[i];
        const rot = Number(road.rotation);
        const nx = random.randint(2, 4);
        const ny = random.randint(2, 3);
        const identity = pick_field_identity(stubble_needed);
        const proto = make_plot(0, 0, rot, nx, ny, identity, 0);
        const setback = proto.half_h + 150;
        const side = random.choice([-1, 1]);
        const offset = local_to_world(
            road.world_coords[0], road.world_coords[1], rot, 0, side * setback
        );
        const facing = side > 0 ? 0 : 2;
        const plot = make_plot(
            offset[0], offset[1], rot, nx, ny, identity, facing
        );
        if (try_add_plot(plot, plots, objects, corridors, buildings, boxes, world_half)) {
            if (identity === "field_stubble") {
                stubble_needed = false;
            }
        }
    }

    const farms = [];
    for (let i = 0; i < buildings.length; i++) {
        const id = buildings[i].world_builder_identity;
        if (id === "barn" || id === "wooden_cottage") {
            farms.push(buildings[i]);
        }
    }
    for (let i = 0; i < farms.length; i++) {
        const farm = farms[i];
        const nx = random.randint(2, 3);
        const ny = random.randint(2, 3);
        const identity = pick_field_identity(stubble_needed);
        const rot = Number(farm.rotation);
        const proto = make_plot(0, 0, rot, nx, ny, identity, -1);
        const ang = random.uniform(0, Math.PI * 2);
        const dist = proto.half_w + building_half_extent(farm.world_builder_identity) + 80;
        const plot = make_plot(
            farm.world_coords[0] + Math.cos(ang) * dist,
            farm.world_coords[1] + Math.sin(ang) * dist,
            rot, nx, ny, identity, -1
        );
        if (try_add_plot(plot, plots, objects, corridors, buildings, boxes, world_half)) {
            if (identity === "field_stubble") {
                stubble_needed = false;
            }
        }
    }

    const open_target = plots.length + random.randint(6, 12);
    let attempts = 0;
    while (plots.length < open_target && attempts < 180) {
        attempts += 1;
        const nx = random.randint(2, 4);
        const ny = random.randint(2, 3);
        const identity = pick_field_identity(stubble_needed || random.random() < 0.4);
        const rot = random.choice([0, 90, 18, 72, 108, 162]);
        const cx = random.uniform(-world_half + 1800, world_half - 1800);
        const cy = random.uniform(-world_half + 1800, world_half - 1800);
        const plot = make_plot(cx, cy, rot, nx, ny, identity, -1);
        if (try_add_plot(plot, plots, objects, corridors, buildings, boxes, world_half)) {
            if (identity === "field_stubble") {
                stubble_needed = false;
            }
        }
    }

    return objects;
}

export function field_tile_corners(tile: any): number[][] {
    const rot = Number(tile.rotation !== undefined ? tile.rotation : tile.rotation_angle);
    return rotated_rect_corners(
        tile.world_coords[0], tile.world_coords[1], rot, FIELD_OPAQUE_HALF
    );
}

export function farm_object_hits_building(obj: any, building: any, radius: number): boolean {
    const half = building_half_extent(building.world_builder_identity);
    const dx = obj.world_coords[0] - building.world_coords[0];
    const dy = obj.world_coords[1] - building.world_coords[1];
    return dx * dx + dy * dy < (half + radius) * (half + radius);
}

