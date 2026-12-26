/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : Eastern Front road type registry. Add a type here, sprites, and
 * an object definition to extend the set.
 */

export const ROAD_SEGMENT_LENGTH = 300;
export const ROAD_CLEARANCE_MARGIN = 28;
export const ROAD_SHOULDER_MARGIN = 12;
export const UNITS_PER_FOOT = 8.0608;

export type RoadKind = "straight" | "t" | "cross" | "end" | "join";

export type RoadTypeDef = {
    id: string;
    width: number;
    segment_length: number;
    clearance_margin: number;
    shoulder_margin: number;
    identities: {
        straight: string;
        t: string;
        cross: string;
        end: string;
        join: string;
    };
};

function make_type(id: string, width: number): RoadTypeDef {
    return {
        id: id,
        width: width,
        segment_length: ROAD_SEGMENT_LENGTH,
        clearance_margin: ROAD_CLEARANCE_MARGIN,
        shoulder_margin: ROAD_SHOULDER_MARGIN,
        identities: {
            straight: id,
            t: id + "_t",
            cross: id + "_cross",
            end: id + "_end",
            join: id + "_join",
        },
    };
}

// Visible widths at 8.06 px/ft:
// main_road ~17 ft, dirt_road ~13.5 ft, country_track ~10.5 ft.
export const ROAD_TYPES: Record<string, RoadTypeDef> = {
    "main_road": make_type("main_road", 138),
    "dirt_road": make_type("dirt_road", 110),
    "country_track": make_type("country_track", 86),
};

export const ROAD_TYPE_IDS = ["main_road", "dirt_road", "country_track"];

const IDENTITY_TO_TYPE: Record<string, string> = {};
const IDENTITY_TO_KIND: Record<string, RoadKind> = {};

function register_identities(): void {
    for (let i = 0; i < ROAD_TYPE_IDS.length; i++) {
        const def = ROAD_TYPES[ROAD_TYPE_IDS[i]];
        IDENTITY_TO_TYPE[def.identities.straight] = def.id;
        IDENTITY_TO_TYPE[def.identities.t] = def.id;
        IDENTITY_TO_TYPE[def.identities.cross] = def.id;
        IDENTITY_TO_TYPE[def.identities.end] = def.id;
        IDENTITY_TO_TYPE[def.identities.join] = def.id;
        IDENTITY_TO_KIND[def.identities.straight] = "straight";
        IDENTITY_TO_KIND[def.identities.t] = "t";
        IDENTITY_TO_KIND[def.identities.cross] = "cross";
        IDENTITY_TO_KIND[def.identities.end] = "end";
        IDENTITY_TO_KIND[def.identities.join] = "join";
    }
}

register_identities();

export function is_road_identity(identity: any): boolean {
    return Object.prototype.hasOwnProperty.call(IDENTITY_TO_TYPE, identity);
}

export function road_type_for_identity(identity: any): RoadTypeDef | null {
    if (!is_road_identity(identity)) {
        return null;
    }
    return ROAD_TYPES[IDENTITY_TO_TYPE[identity]];
}

export function road_kind_for_identity(identity: any): RoadKind | null {
    if (!is_road_identity(identity)) {
        return null;
    }
    return IDENTITY_TO_KIND[identity];
}

export function all_road_identities(): string[] {
    const ids = [];
    for (let i = 0; i < ROAD_TYPE_IDS.length; i++) {
        const def = ROAD_TYPES[ROAD_TYPE_IDS[i]];
        ids.push(def.identities.straight);
        ids.push(def.identities.t);
        ids.push(def.identities.cross);
        ids.push(def.identities.end);
        if (def.id !== "main_road") {
            ids.push(def.identities.join);
        }
    }
    return ids;
}

export function road_half_width(def: RoadTypeDef): number {
    return def.width / 2.0;
}

export function road_corridor_half(def: RoadTypeDef): number {
    return def.width / 2.0 + def.clearance_margin;
}

export function road_stamp_half(def: RoadTypeDef): number {
    return def.width / 2.0 + def.shoulder_margin;
}

export type RoadCorridor = {
    start: number[];
    end: number[];
    width: number;
    road_type: string;
    half_width: number;
    corridor_half: number;
};

export function heading_from_rotation(rotation: number): number[] {
    const r = rotation * Math.PI / 180;
    return [-Math.sin(r), -Math.cos(r)];
}

export function corridor_from_road_object(obj: any): RoadCorridor | null {
    const def = road_type_for_identity(obj.world_builder_identity);
    if (def === null) {
        return null;
    }
    const rot = Number(obj.rotation !== undefined ? obj.rotation : obj.rotation_angle);
    const half_len = def.segment_length / 2.0;
    const heading = heading_from_rotation(rot);
    const cx = obj.world_coords[0];
    const cy = obj.world_coords[1];
    return {
        start: [cx - heading[0] * half_len, cy - heading[1] * half_len],
        end: [cx + heading[0] * half_len, cy + heading[1] * half_len],
        width: def.width,
        road_type: def.id,
        half_width: road_half_width(def),
        corridor_half: road_corridor_half(def),
    };
}

export function axis_heading(rotation: number): number[] {
    return heading_from_rotation(rotation);
}

export function road_runs_along_x(rotation: number): boolean {
    const r = ((rotation % 360) + 360) % 360;
    return (r >= 45 && r < 135) || (r >= 225 && r < 315);
}

export function point_in_corridor(
    x: number, y: number, corridor: RoadCorridor, extra: number = 0
): boolean {
    const half = corridor.corridor_half + extra;
    const sx = corridor.start[0];
    const sy = corridor.start[1];
    const dx = corridor.end[0] - sx;
    const dy = corridor.end[1] - sy;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-6) {
        const px = x - sx;
        const py = y - sy;
        return px * px + py * py <= half * half;
    }
    let t = ((x - sx) * dx + (y - sy) * dy) / len2;
    if (t < 0) {
        t = 0;
    } else if (t > 1) {
        t = 1;
    }
    const cx = sx + dx * t;
    const cy = sy + dy * t;
    const ox = x - cx;
    const oy = y - cy;
    return ox * ox + oy * oy <= half * half;
}

export function corridors_from_map_objects(map_objects: any[]): RoadCorridor[] {
    const corridors = [];
    for (let i = 0; i < map_objects.length; i++) {
        const corridor = corridor_from_road_object(map_objects[i]);
        if (corridor !== null) {
            corridors.push(corridor);
        }
    }
    return corridors;
}

export const BUILDING_SPRITE_HALF: Record<string, number> = {
    "warehouse": 406.5,
    "hangar": 400,
    "wooden_cottage": 121,
    "village_house": 164,
    "barn": 222,
    "townhouse_l": 198,
    "village_church": 248,
    "ruined_house": 155,
    "factory_hall": 323,
    "machine_shop": 224,
    "freight_depot": 288,
    "grain_mill": 256,
    "ruined_factory": 272,
};

export function building_half_extent(identity: string): number {
    if (Object.prototype.hasOwnProperty.call(BUILDING_SPRITE_HALF, identity)) {
        return BUILDING_SPRITE_HALF[identity];
    }
    return 80;
}

export function rotated_rect_corners(
    cx: number, cy: number, rotation: number, half: number
): number[][] {
    // Match math_2d.get_vector_rotation: local offsets are rotated into world.
    const rad = rotation * Math.PI / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    const locals = [[-half, -half], [half, -half], [half, half], [-half, half]];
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

function project_poly(corners: number[][], ax: number, ay: number): number[] {
    let min_p = Infinity;
    let max_p = -Infinity;
    for (let i = 0; i < corners.length; i++) {
        const p = corners[i][0] * ax + corners[i][1] * ay;
        if (p < min_p) {
            min_p = p;
        }
        if (p > max_p) {
            max_p = p;
        }
    }
    return [min_p, max_p];
}

function corridor_corners(corridor: RoadCorridor): number[][] {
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
    const sx = corridor.start[0];
    const sy = corridor.start[1];
    const ex = corridor.end[0];
    const ey = corridor.end[1];
    return [
        [sx + px * half, sy + py * half],
        [ex + px * half, ey + py * half],
        [ex - px * half, ey - py * half],
        [sx - px * half, sy - py * half],
    ];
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
            const pa = project_poly(a, ax, ay);
            const pb = project_poly(b, ax, ay);
            if (pa[1] < pb[0] || pb[1] < pa[0]) {
                return false;
            }
        }
    }
    return true;
}

export function building_overlaps_corridor(
    building: any, corridor: RoadCorridor
): boolean {
    const half = building_half_extent(building.world_builder_identity);
    const rot = Number(building.rotation !== undefined
        ? building.rotation : building.rotation_angle);
    const corners = rotated_rect_corners(
        building.world_coords[0], building.world_coords[1], rot, half
    );
    return sat_overlap(corners, corridor_corners(corridor));
}

export function building_overlaps_any_corridor(
    building: any, corridors: RoadCorridor[]
): boolean {
    for (let i = 0; i < corridors.length; i++) {
        if (building_overlaps_corridor(building, corridors[i])) {
            return true;
        }
    }
    return false;
}
