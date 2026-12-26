/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : axis-aligned road graph used by map generation.
 */

import { MapObject } from "./map_object.js";
import {
    ROAD_SEGMENT_LENGTH,
    ROAD_TYPES,
    RoadCorridor,
    road_corridor_half,
} from "./road_types.js";

export type RoadSegment = {
    start: number[];
    end: number[];
    width: number;
    road_type: string;
};

export type RoadNetwork = {
    segments: RoadSegment[];
    corridors: RoadCorridor[];
    map_objects: MapObject[];
    main_y: number;
    map_half: number;
};

type Junction = {
    coords: number[];
    kind: string;
    rot: number;
    type: string;
};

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

function rotation_for_axis(along_x: boolean): number {
    // rotation 270: heading east, sprite turned so the strip runs along X.
    // rotation 0: strip runs along Y.
    if (along_x) {
        return 270;
    }
    return 0;
}

function end_rotation(along_x: boolean, fade_positive: boolean): number {
    // end sprite at rotation 0 fades toward +Y.
    // 90 CCW: fade toward +X. 180: fade toward -Y. 270: fade toward -X.
    if (along_x) {
        if (fade_positive) {
            return 90;
        }
        return 270;
    }
    if (fade_positive) {
        return 0;
    }
    return 180;
}

function place_tile(
    objects: MapObject[], identity: string, name: string,
    coords: number[], rotation: number
): void {
    objects.push(new MapObject(identity, name, coords, rotation, []));
}

function lay_straight_axis(
    objects: MapObject[],
    start: number[],
    end: number[],
    road_type: string,
    cap_start: boolean,
    cap_end: boolean
): void {
    const def = ROAD_TYPES[road_type];
    const along_x = Math.abs(end[0] - start[0]) >= Math.abs(end[1] - start[1]);
    const rotation = rotation_for_axis(along_x);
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
        let identity = def.identities.straight;
        let tile_rot = rotation;
        if (cap_start && i === 0) {
            identity = def.identities.end;
            tile_rot = end_rotation(along_x, dir < 0);
        } else if (cap_end && i === count - 1) {
            identity = def.identities.end;
            tile_rot = end_rotation(along_x, dir > 0);
        }
        place_tile(objects, identity, road_type, coords, tile_rot);
    }
}

export function generate_road_network(
    towns: any[], map_half: number
): RoadNetwork {
    const network: RoadNetwork = {
        segments: [],
        corridors: [],
        map_objects: [],
        main_y: 0,
        map_half: map_half,
    };

    if (towns.length === 0) {
        network.main_y = 0;
    } else {
        let y_sum = 0;
        for (let i = 0; i < towns.length; i++) {
            y_sum += towns[i].world_coords[1];
        }
        network.main_y = y_sum / towns.length;
    }

    const main_y = network.main_y;
    add_segment(
        network,
        [-map_half, main_y],
        [map_half, main_y],
        "main_road"
    );

    const junctions: Junction[] = [];
    const street_half = 1500;
    const track_len = 820;

    for (let ti = 0; ti < towns.length; ti++) {
        const town = towns[ti];
        const tx = town.world_coords[0];
        town.world_coords = [tx, main_y];

        add_segment(
            network,
            [tx, main_y - street_half],
            [tx, main_y + street_half],
            "dirt_road"
        );
        junctions.push({
            coords: [tx, main_y],
            kind: "cross",
            rot: 0,
            type: "main_road",
        });

        const track_y = main_y + 780;
        add_segment(
            network,
            [tx, track_y],
            [tx + track_len, track_y],
            "country_track"
        );
        junctions.push({
            coords: [tx, track_y],
            kind: "t",
            rot: 0,
            type: "dirt_road",
        });
    }

    lay_straight_axis(
        network.map_objects,
        [-map_half, main_y],
        [map_half, main_y],
        "main_road",
        false,
        false
    );

    for (let ti = 0; ti < towns.length; ti++) {
        const tx = towns[ti].world_coords[0];
        lay_straight_axis(
            network.map_objects,
            [tx, main_y - street_half],
            [tx, main_y + street_half],
            "dirt_road",
            true,
            true
        );
        lay_straight_axis(
            network.map_objects,
            [tx, main_y + 780],
            [tx + track_len, main_y + 780],
            "country_track",
            false,
            true
        );
    }

    for (let i = 0; i < junctions.length; i++) {
        const j = junctions[i];
        const def = ROAD_TYPES[j.type];
        const identity = j.kind === "cross" ? def.identities.cross : def.identities.t;
        place_tile(network.map_objects, identity, j.type, j.coords, j.rot);
    }

    return network;
}

export function point_hits_corridors(
    x: number, y: number, corridors: RoadCorridor[], extra: number = 0
): boolean {
    for (let i = 0; i < corridors.length; i++) {
        const c = corridors[i];
        const half = c.corridor_half + extra;
        const min_x = Math.min(c.start[0], c.end[0]);
        const max_x = Math.max(c.start[0], c.end[0]);
        const min_y = Math.min(c.start[1], c.end[1]);
        const max_y = Math.max(c.start[1], c.end[1]);
        const along_x = Math.abs(c.end[0] - c.start[0]) >= Math.abs(c.end[1] - c.start[1]);
        if (along_x) {
            if (x >= min_x - half && x <= max_x + half
                && Math.abs(y - c.start[1]) <= half) {
                return true;
            }
        } else if (y >= min_y - half && y <= max_y + half
            && Math.abs(x - c.start[0]) <= half) {
            return true;
        }
    }
    return false;
}
