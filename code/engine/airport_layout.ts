/**
 * Eastern Front airfield layouts for airport map areas.
 *
 * repo : https://github.com/openmarmot/twe
 *
 * notes : three compressed 1944-45 field types. Landing grounds are about
 * 10240 x 5120 units (~390 x 195 m). Objects stay at true sprite size.
 * Static only: no parked aircraft, guns, or crews.
 */

import * as random from "../ts_compat/random.js";

import { MapObject } from "./map_object.js";
import type { AirportBox } from "./road_network.js";
import * as math_2d from "./math_2d.js";

export const AIRFIELD_TILE = 256;
export const AIRFIELD_TILES_LONG = 40;
export const AIRFIELD_TILES_WIDE = 20;
export const AIRFIELD_HALF_LONG = (AIRFIELD_TILES_LONG * AIRFIELD_TILE) / 2;
export const AIRFIELD_HALF_WIDE = (AIRFIELD_TILES_WIDE * AIRFIELD_TILE) / 2;

export type AirfieldType = "luftwaffe_forward" | "fliegerhorst" | "soviet_strip";

const GRASS_IDS = ["airfield_grass", "airfield_grass_b", "airfield_grass_c"];
const TRACK_IDS = [
    "airfield_worn_track", "airfield_worn_track_b", "airfield_worn_track_c",
];
const GRAVEL_IDS = ["airfield_gravel", "airfield_gravel_b", "airfield_gravel_c"];
const TREE_IDS = [
    "pinus_sylvestris", "betula_pendula", "picea_abies", "abies_alba",
];
const TILE_ROTS = [0, 90, 180, 270];

const GROUND_IDS = new Set([
    ...GRASS_IDS, ...TRACK_IDS, ...GRAVEL_IDS, "concrete_square",
    "landing_t", "slit_trench",
]);

const FOOTPRINT_IDS = new Set([
    ...GROUND_IDS,
    "hangar", "hangar_camo", "field_hangar_wooden", "tent_hangar",
    "wooden_barracks_hut", "flight_control_hut", "control_building_brick",
    "turf_dugout", "soviet_log_shelter",
    "revetment_fighter", "revetment_twin", "camo_net", "windsock",
    "flak_pit_light", "flak_pit_heavy", "barbed_wire_fence",
]);

const SOLID_RADIUS: Record<string, number> = {
    "hangar": 430,
    "hangar_camo": 430,
    "field_hangar_wooden": 640,
    "tent_hangar": 340,
    "wooden_barracks_hut": 420,
    "flight_control_hut": 220,
    "control_building_brick": 300,
    "turf_dugout": 130,
    "soviet_log_shelter": 230,
    "revetment_fighter": 340,
    "revetment_twin": 520,
    "flak_pit_light": 140,
    "flak_pit_heavy": 220,
    "windsock": 40,
    "barbed_wire_fence": 50,
    "55_gallon_drum": 18,
    "german_fuel_can": 12,
    "german_mg_ammo_can": 12,
    "vehicle_fuel_tank": 28,
    "bomb_sc250": 22,
    "bomb_fab100": 16,
    "bomb_fab250": 22,
    "bomb_fab500": 28,
    "crate": 18,
    "small_crate": 12,
    "crate_random_consumables": 18,
};

type Solid = { x: number; y: number; r: number; id: string };

type FieldFrame = {
    origin: number[];
    heading: number;
    objects: any[];
    solids: Solid[];
    field_type: AirfieldType;
    soviet_bombs: boolean;
};

export function is_airfield_ground_identity(identity: any): boolean {
    return GROUND_IDS.has(identity);
}

export function is_airfield_footprint_identity(identity: any): boolean {
    return FOOTPRINT_IDS.has(identity);
}

export function pick_airfield_type(defending_faction: any): AirfieldType {
    const faction = defending_faction === null || defending_faction === undefined
        ? ""
        : String(defending_faction);
    if (faction === "soviet") {
        return "soviet_strip";
    }
    if (faction === "german") {
        return random.randint(1, 100) <= 72 ? "luftwaffe_forward" : "fliegerhorst";
    }
    if (faction === "american") {
        return random.randint(1, 100) <= 55 ? "luftwaffe_forward" : "fliegerhorst";
    }
    const roll = random.randint(1, 100);
    if (roll <= 58) {
        return "luftwaffe_forward";
    }
    if (roll <= 82) {
        return "fliegerhorst";
    }
    return "soviet_strip";
}

function tile_rotation(): number {
    return random.choice(TILE_ROTS);
}

function pick_mixed(ids: string[]): string {
    return random.choice(ids);
}

function local_to_world(
    origin: number[], heading: number, along: number, across: number
): number[] {
    const rad = heading * Math.PI / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    return [
        origin[0] + along * c - across * s,
        origin[1] + along * s + across * c,
    ];
}

function add_object(
    frame: FieldFrame, identity: string, name: string,
    along: number, across: number, rotation: number
): any {
    const coords = local_to_world(frame.origin, frame.heading, along, across);
    const obj = new MapObject(identity, name, coords, rotation, []);
    frame.objects.push(obj);
    const radius = SOLID_RADIUS[identity];
    if (radius !== undefined) {
        frame.solids.push({
            x: coords[0], y: coords[1], r: radius, id: identity,
        });
    }
    return obj;
}

function solids_clear(frame: FieldFrame, along: number, across: number, radius: number): boolean {
    const coords = local_to_world(frame.origin, frame.heading, along, across);
    for (let i = 0; i < frame.solids.length; i++) {
        const other = frame.solids[i];
        const dx = coords[0] - other.x;
        const dy = coords[1] - other.y;
        const need = radius + other.r + 24;
        if (dx * dx + dy * dy < need * need) {
            return false;
        }
    }
    return true;
}

function try_solid(
    frame: FieldFrame, identity: string, name: string,
    along: number, across: number, rotation: number
): boolean {
    const radius = SOLID_RADIUS[identity] || 40;
    if (!solids_clear(frame, along, across, radius)) {
        return false;
    }
    add_object(frame, identity, name, along, across, rotation);
    return true;
}

function add_world_area(
    frame: FieldFrame, name: string, along: number, across: number
): void {
    add_object(frame, "world_area_airport", name, along, across, 0);
}

function lay_ground_pad(frame: FieldFrame, ids: string[]): void {
    const half_l = AIRFIELD_TILES_LONG / 2;
    const half_w = AIRFIELD_TILES_WIDE / 2;
    for (let i = 0; i < AIRFIELD_TILES_LONG; i++) {
        for (let j = 0; j < AIRFIELD_TILES_WIDE; j++) {
            const along = (i - half_l + 0.5) * AIRFIELD_TILE;
            const across = (j - half_w + 0.5) * AIRFIELD_TILE;
            add_object(frame, pick_mixed(ids), "", along, across, tile_rotation());
        }
    }
}

function strip_rotation(frame: FieldFrame): number {
    // Keep ruts and gravel running with the takeoff heading.
    return math_2d.get_normalized_angle(
        frame.heading + random.choice([0, 180])
    );
}

function lay_strip(
    frame: FieldFrame, ids: string[], half_width_tiles: number, length_tiles: number
): void {
    const half_l = length_tiles / 2;
    for (let i = 0; i < length_tiles; i++) {
        for (let j = -half_width_tiles; j <= half_width_tiles; j++) {
            const along = (i - half_l + 0.5) * AIRFIELD_TILE;
            const across = j * AIRFIELD_TILE;
            add_object(frame, pick_mixed(ids), "", along, across, strip_rotation(frame));
        }
    }
}

function lay_taxi(
    frame: FieldFrame, ids: string[],
    along0: number, across0: number, along1: number, across1: number
): void {
    const dist = Math.hypot(along1 - along0, across1 - across0);
    const steps = Math.max(1, Math.round(dist / AIRFIELD_TILE));
    for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const along = along0 + (along1 - along0) * t;
        const across = across0 + (across1 - across0) * t;
        add_object(frame, pick_mixed(ids), "", along, across, strip_rotation(frame));
    }
}

function lay_concrete_runway(frame: FieldFrame): void {
    const spacing = 80;
    const length = 6400;
    const width_count = 4;
    const along_count = Math.round(length / spacing);
    for (let i = 0; i < along_count; i++) {
        const along = (i - (along_count - 1) / 2) * spacing;
        for (let w = 0; w < width_count; w++) {
            const across = (w - (width_count - 1) / 2) * spacing;
            add_object(
                frame, "concrete_square", "", along, across, tile_rotation()
            );
        }
    }
}

function lay_concrete_apron(
    frame: FieldFrame, along: number, across: number, tiles_along: number, tiles_across: number
): void {
    const spacing = 80;
    for (let i = 0; i < tiles_along; i++) {
        for (let j = 0; j < tiles_across; j++) {
            add_object(
                frame,
                "concrete_square",
                "",
                along + (i - (tiles_along - 1) / 2) * spacing,
                across + (j - (tiles_across - 1) / 2) * spacing,
                tile_rotation(),
            );
        }
    }
}

function building_rotation(frame: FieldFrame, face_across_sign: number): number {
    // Buildings face local +across when rotation matches the field heading.
    if (face_across_sign >= 0) {
        return math_2d.get_normalized_angle(frame.heading + 90);
    }
    return math_2d.get_normalized_angle(frame.heading - 90);
}

function revetment_rotation(frame: FieldFrame, edge_sign: number): number {
    // Opening sits on sprite +Y. Face the opening toward the landing ground.
    if (edge_sign >= 0) {
        return math_2d.get_normalized_angle(frame.heading - 90);
    }
    return math_2d.get_normalized_angle(frame.heading + 90);
}

function place_trees_behind(
    frame: FieldFrame, along: number, across: number, count: number
): void {
    const outward = across >= 0 ? 1 : -1;
    for (let n = 0; n < count; n++) {
        const t_along = along + random.randint(-180, 180);
        const t_across = across + outward * random.randint(220, 520);
        add_object(
            frame,
            random.choice(TREE_IDS),
            "",
            t_along,
            t_across,
            random.randint(0, 359),
        );
    }
}

function place_revetments(
    frame: FieldFrame, edge_sign: number, count: number, twin_chance: number
): number[][] {
    const placed: number[][] = [];
    const edge = edge_sign * (AIRFIELD_HALF_WIDE - 180);
    let along = -AIRFIELD_HALF_LONG + 700;
    let tries = 0;
    while (placed.length < count && tries < count * 12) {
        tries += 1;
        const twin = random.random() < twin_chance;
        const identity = twin ? "revetment_twin" : "revetment_fighter";
        const radius = SOLID_RADIUS[identity];
        const jitter_across = edge + edge_sign * random.randint(-80, 140);
        const jitter_along = along + random.randint(-90, 90);
        if (Math.abs(jitter_along) > AIRFIELD_HALF_LONG - 400) {
            along += random.randint(900, 1400);
            continue;
        }
        if (try_solid(
            frame, identity, identity, jitter_along, jitter_across,
            revetment_rotation(frame, edge_sign)
        )) {
            placed.push([jitter_along, jitter_across]);
            if (random.random() < 0.55) {
                add_object(
                    frame, "camo_net", "camo net",
                    jitter_along, jitter_across, random.choice(TILE_ROTS)
                );
            }
            if (random.random() < 0.7) {
                place_trees_behind(frame, jitter_along, jitter_across, random.randint(2, 4));
            }
            scatter_clutter(
                frame, "german_mg_ammo_can", "ammo can",
                jitter_along, jitter_across - edge_sign * 300, random.randint(1, 3), 70
            );
            if (frame.field_type !== "soviet_strip") {
                scatter_clutter(
                    frame, "german_fuel_can", "fuel can",
                    jitter_along + 80, jitter_across - edge_sign * 320, random.randint(2, 4), 80
                );
            }
        }
        along += random.randint(1050, 1750);
        if (along > AIRFIELD_HALF_LONG - 500) {
            along = -AIRFIELD_HALF_LONG + 700 + random.randint(0, 400);
        }
        void radius;
    }
    return placed;
}

function place_light_flak(frame: FieldFrame, count: number): void {
    const spots = [
        [-AIRFIELD_HALF_LONG + 280, AIRFIELD_HALF_WIDE - 80],
        [AIRFIELD_HALF_LONG - 280, AIRFIELD_HALF_WIDE - 80],
        [-AIRFIELD_HALF_LONG + 280, -AIRFIELD_HALF_WIDE + 80],
        [AIRFIELD_HALF_LONG - 280, -AIRFIELD_HALF_WIDE + 80],
        [0, AIRFIELD_HALF_WIDE + 220],
        [0, -AIRFIELD_HALF_WIDE - 220],
        [-AIRFIELD_HALF_LONG - 180, 0],
        [AIRFIELD_HALF_LONG + 180, 0],
    ];
    random.shuffle(spots);
    let placed = 0;
    for (let i = 0; i < spots.length && placed < count; i++) {
        if (try_solid(
            frame, "flak_pit_light", "light flak pit",
            spots[i][0], spots[i][1], random.choice(TILE_ROTS)
        )) {
            placed += 1;
            scatter_clutter(
                frame, "german_mg_ammo_can", "ammo can",
                spots[i][0] + 180, spots[i][1], random.randint(2, 4), 50
            );
        }
    }
}

function place_heavy_battery(frame: FieldFrame, along: number, across: number): void {
    const pits = random.randint(4, 6);
    try_solid(
        frame, "flight_control_hut", "fire control post",
        along, across, building_rotation(frame, across >= 0 ? 1 : -1)
    );
    for (let i = 0; i < pits; i++) {
        const ang = (i / pits) * Math.PI * 2 + random.uniform(-0.12, 0.12);
        const rad = random.uniform(520, 680);
        if (!try_solid(
            frame, "flak_pit_heavy", "heavy flak pit",
            along + Math.cos(ang) * rad,
            across + Math.sin(ang) * rad,
            random.choice(TILE_ROTS),
        )) {
            try_solid(
                frame, "flak_pit_heavy", "heavy flak pit",
                along + Math.cos(ang) * (rad + 180),
                across + Math.sin(ang) * (rad + 180),
                random.choice(TILE_ROTS),
            );
        }
        scatter_clutter(
            frame, "german_mg_ammo_can", "ammo can",
            along + Math.cos(ang) * (rad + 220),
            across + Math.sin(ang) * (rad + 220),
            random.randint(2, 3), 50
        );
    }
}

function place_slit_trenches(frame: FieldFrame, count: number, across: number): void {
    for (let i = 0; i < count; i++) {
        const along = random.uniform(-AIRFIELD_HALF_LONG + 400, AIRFIELD_HALF_LONG - 400);
        add_object(
            frame, "slit_trench", "slit trench",
            along, across + random.randint(-80, 80),
            math_2d.get_normalized_angle(frame.heading + random.choice([0, 180])),
        );
    }
}

function place_wire(frame: FieldFrame, edge_sign: number): void {
    const across = edge_sign * (AIRFIELD_HALF_WIDE + 380);
    const rot = math_2d.get_normalized_angle(frame.heading);
    for (let along = -AIRFIELD_HALF_LONG + 200; along <= AIRFIELD_HALF_LONG - 200; along += 90) {
        try_solid(frame, "barbed_wire_fence", "barbed wire", along, across, rot);
    }
}

function scatter_clutter(
    frame: FieldFrame, identity: string, name: string,
    along: number, across: number, count: number, spread: number
): void {
    for (let i = 0; i < count; i++) {
        place_dump_item(frame, identity, name, along, across, spread);
    }
}

function place_dump_item(
    frame: FieldFrame, identity: string, name: string,
    along: number, across: number, spread: number
): boolean {
    for (let attempt = 0; attempt < 18; attempt++) {
        const a = along + random.randint(-spread, spread);
        const c = across + random.randint(-spread, spread);
        const radius = SOLID_RADIUS[identity] || 16;
        const coords = local_to_world(frame.origin, frame.heading, a, c);
        let clear = true;
        for (let i = 0; i < frame.solids.length; i++) {
            const other = frame.solids[i];
            const dx = coords[0] - other.x;
            const dy = coords[1] - other.y;
            const need = radius + other.r + 6;
            if (dx * dx + dy * dy < need * need) {
                clear = false;
                break;
            }
        }
        if (clear) {
            add_object(frame, identity, name, a, c, random.randint(0, 359));
            return true;
        }
    }
    return false;
}

function dump_cluster(
    frame: FieldFrame, along: number, across: number, kind: "fuel" | "ammo"
): void {
    if (kind === "fuel") {
        const drums = random.randint(8, 14);
        for (let i = 0; i < drums; i++) {
            place_dump_item(frame, "55_gallon_drum", "fuel drum", along, across, 160);
        }
        const cans = frame.field_type === "soviet_strip"
            ? random.randint(2, 4)
            : random.randint(8, 14);
        for (let i = 0; i < cans; i++) {
            place_dump_item(frame, "german_fuel_can", "fuel can", along, across, 200);
        }
        if (random.random() < 0.7) {
            place_dump_item(frame, "vehicle_fuel_tank", "fuel tank", along, across, 80);
        }
    } else {
        const bombs = frame.soviet_bombs
            ? ["bomb_fab100", "bomb_fab250", "bomb_fab500"]
            : ["bomb_sc250"];
        const bomb_count = random.randint(5, 9);
        for (let i = 0; i < bomb_count; i++) {
            place_dump_item(frame, random.choice(bombs), "bomb", along, across, 170);
        }
        const crates = ["crate", "small_crate", "crate_random_consumables"];
        for (let i = 0; i < random.randint(3, 6); i++) {
            place_dump_item(frame, random.choice(crates), "crate", along, across, 190);
        }
        const ammo_cans = random.randint(4, 8);
        for (let i = 0; i < ammo_cans; i++) {
            place_dump_item(frame, "german_mg_ammo_can", "ammo can", along, across, 180);
        }
    }
    if (random.random() < 0.6) {
        add_object(
            frame, "camo_net", "camo net",
            along, across, random.choice(TILE_ROTS)
        );
    }
    if (random.random() < 0.5) {
        add_object(
            frame, "slit_trench", "slit trench",
            along + 180, across, frame.heading
        );
    }
}

function place_dumps(frame: FieldFrame, hangar_across_sign: number): void {
    // Fuel and ammo sit beyond opposite ends / far corners, well apart.
    const fuel_along = -AIRFIELD_HALF_LONG - random.randint(700, 1100);
    const fuel_across = hangar_across_sign * (AIRFIELD_HALF_WIDE + random.randint(900, 1300));
    const ammo_along = AIRFIELD_HALF_LONG + random.randint(700, 1100);
    const ammo_across = -hangar_across_sign * (AIRFIELD_HALF_WIDE + random.randint(900, 1300));
    dump_cluster(frame, fuel_along, fuel_across, "fuel");
    dump_cluster(frame, ammo_along, ammo_across, "ammo");
}

function place_control_post(
    frame: FieldFrame, identity: string, along: number, across: number, face_sign: number
): void {
    try_solid(
        frame, identity, identity, along, across, building_rotation(frame, face_sign)
    );
    add_object(
        frame, "landing_t", "landing T",
        along + 280, across - face_sign * 220, frame.heading
    );
    try_solid(
        frame, "windsock", "windsock",
        along - 420, across + face_sign * 180, 0
    );
}

function generate_luftwaffe_forward(frame: FieldFrame): void {
    lay_ground_pad(frame, GRASS_IDS);
    lay_strip(frame, TRACK_IDS, 1, AIRFIELD_TILES_LONG - 2);

    const hangar_sign = random.choice([-1, 1]);
    const hangar_across = hangar_sign * (AIRFIELD_HALF_WIDE + 900);
    const hangar_count = random.randint(1, 2);
    const hangar_alongs: number[] = [];
    for (let i = 0; i < hangar_count; i++) {
        const identity = random.random() < 0.62 ? "field_hangar_wooden" : "tent_hangar";
        const along = -900 + i * 1600 + random.randint(-80, 80);
        if (try_solid(
            frame, identity, identity, along, hangar_across,
            building_rotation(frame, -hangar_sign)
        )) {
            hangar_alongs.push(along);
            lay_taxi(frame, TRACK_IDS, along, hangar_sign * 200, along, hangar_across - hangar_sign * 200);
            scatter_clutter(
                frame, "german_fuel_can", "fuel can",
                along, hangar_across - hangar_sign * 760, random.randint(4, 7), 140
            );
            scatter_clutter(
                frame, "german_mg_ammo_can", "ammo can",
                along + 180, hangar_across - hangar_sign * 720, random.randint(2, 4), 100
            );
        }
    }

    const barracks_across = hangar_sign * (AIRFIELD_HALF_WIDE + 2300);
    const barracks_n = random.randint(2, 4);
    let barracks_placed = 0;
    for (let i = 0; i < barracks_n + 4 && barracks_placed < barracks_n; i++) {
        const along = -1800 + i * 900 + random.randint(-60, 60);
        if (try_solid(
            frame, "wooden_barracks_hut", "barracks hut",
            along, barracks_across, building_rotation(frame, -hangar_sign)
        )) {
            barracks_placed += 1;
            place_trees_behind(frame, along, barracks_across, random.randint(2, 4));
        }
    }

    const control_along = AIRFIELD_HALF_LONG - 420;
    const control_across = -hangar_sign * (AIRFIELD_HALF_WIDE - 80);
    place_control_post(
        frame, "flight_control_hut", control_along, control_across, -hangar_sign
    );

    const disp_a = place_revetments(frame, hangar_sign, random.randint(4, 7), 0.22);
    let disp_b: number[][] = [];
    if (random.random() < 0.55) {
        disp_b = place_revetments(frame, -hangar_sign, random.randint(3, 6), 0.18);
    } else {
        disp_b = place_revetments(frame, hangar_sign, random.randint(2, 5), 0.18);
    }

    place_light_flak(frame, random.randint(2, 4));
    place_slit_trenches(frame, random.randint(3, 6), hangar_sign * (AIRFIELD_HALF_WIDE + 260));
    place_dumps(frame, hangar_sign);

    add_world_area(frame, "airport", 0, 0);
    add_world_area(frame, "hangars", hangar_alongs[0] || 0, hangar_across);
    if (disp_a.length > 0) {
        add_world_area(frame, "dispersal", disp_a[0][0], disp_a[0][1]);
    } else {
        add_world_area(frame, "dispersal", -1200, hangar_sign * (AIRFIELD_HALF_WIDE - 180));
    }
    if (disp_b.length > 0) {
        add_world_area(frame, "dispersal far", disp_b[disp_b.length - 1][0], disp_b[disp_b.length - 1][1]);
    } else {
        add_world_area(frame, "dispersal far", 1400, hangar_sign * (AIRFIELD_HALF_WIDE - 180));
    }
    add_world_area(frame, "control", control_along, control_across);
}

function generate_fliegerhorst(frame: FieldFrame): void {
    lay_ground_pad(frame, GRASS_IDS);
    lay_concrete_runway(frame);

    // Partial perimeter track along one long side and one end.
    lay_taxi(
        frame, TRACK_IDS,
        -AIRFIELD_HALF_LONG + 200, AIRFIELD_HALF_WIDE - 280,
        AIRFIELD_HALF_LONG - 200, AIRFIELD_HALF_WIDE - 280
    );
    lay_taxi(
        frame, TRACK_IDS,
        AIRFIELD_HALF_LONG - 200, AIRFIELD_HALF_WIDE - 280,
        AIRFIELD_HALF_LONG - 200, -AIRFIELD_HALF_WIDE + 280
    );

    const hangar_sign = 1;
    const hangar_across = hangar_sign * (AIRFIELD_HALF_WIDE + 820);
    const hangar_ids = ["hangar", "hangar_camo", "field_hangar_wooden", "hangar"];
    random.shuffle(hangar_ids);
    const hangar_n = random.randint(2, 4);
    const hangar_alongs: number[] = [];
    for (let i = 0; i < hangar_n; i++) {
        const along = -1800 + i * 1300;
        const curve = Math.sin((i / Math.max(1, hangar_n - 1)) * Math.PI) * 180;
        const identity = hangar_ids[i % hangar_ids.length];
        if (try_solid(
            frame, identity, identity, along, hangar_across + curve,
            building_rotation(frame, -hangar_sign)
        )) {
            hangar_alongs.push(along);
            scatter_clutter(
                frame, "german_fuel_can", "fuel can",
                along, hangar_across + curve - 760, random.randint(4, 7), 140
            );
            scatter_clutter(
                frame, "german_mg_ammo_can", "ammo can",
                along + 160, hangar_across + curve - 720, random.randint(2, 4), 100
            );
            lay_concrete_apron(frame, along, hangar_across + curve - 420, 8, 5);
            lay_taxi(
                frame, TRACK_IDS,
                along, 240, along, hangar_across + curve - 280
            );
        }
    }

    try_solid(
        frame, "control_building_brick", "control building",
        400, hangar_across + 1180, building_rotation(frame, -hangar_sign)
    );
    add_object(frame, "landing_t", "landing T", AIRFIELD_HALF_LONG - 500, -200, frame.heading);
    try_solid(frame, "windsock", "windsock", AIRFIELD_HALF_LONG - 360, -280, 0);

    const barracks_n = random.randint(3, 5);
    for (let i = 0; i < barracks_n; i++) {
        try_solid(
            frame, "wooden_barracks_hut", "barracks hut",
            -1600 + i * 820, hangar_across + 1900,
            building_rotation(frame, -hangar_sign)
        );
    }

    place_wire(frame, hangar_sign);
    place_wire(frame, -hangar_sign);

    const disp_a = place_revetments(frame, -1, random.randint(4, 7), 0.28);
    const disp_b = place_revetments(frame, 1, random.randint(3, 5), 0.2);

    place_heavy_battery(frame, -AIRFIELD_HALF_LONG - 200, -AIRFIELD_HALF_WIDE - 1400);
    place_light_flak(frame, random.randint(2, 4));
    place_slit_trenches(frame, random.randint(4, 7), hangar_across - 200);
    place_dumps(frame, hangar_sign);

    add_world_area(frame, "airport", 0, 0);
    add_world_area(frame, "hangars", hangar_alongs[0] || 0, hangar_across);
    add_world_area(
        frame, "dispersal",
        disp_a.length > 0 ? disp_a[0][0] : -800,
        disp_a.length > 0 ? disp_a[0][1] : -AIRFIELD_HALF_WIDE + 180
    );
    add_world_area(
        frame, "dispersal far",
        disp_b.length > 0 ? disp_b[0][0] : 900,
        disp_b.length > 0 ? disp_b[0][1] : AIRFIELD_HALF_WIDE - 180
    );
    add_world_area(frame, "flak battery", -AIRFIELD_HALF_LONG - 200, -AIRFIELD_HALF_WIDE - 1400);
    add_world_area(frame, "control", 400, hangar_across + 1180);
}

function generate_soviet_strip(frame: FieldFrame): void {
    // Grass shoulders, gravel landing strip, worn edges.
    lay_ground_pad(frame, GRASS_IDS);
    const strip_len = AIRFIELD_TILES_LONG - 2;
    const half_l = strip_len / 2;
    for (let i = 0; i < strip_len; i++) {
        const along = (i - half_l + 0.5) * AIRFIELD_TILE;
        add_object(frame, pick_mixed(TRACK_IDS), "", along, -4 * AIRFIELD_TILE, strip_rotation(frame));
        add_object(frame, pick_mixed(TRACK_IDS), "", along, 4 * AIRFIELD_TILE, strip_rotation(frame));
        for (let j = -3; j <= 3; j++) {
            add_object(
                frame, pick_mixed(GRAVEL_IDS), "", along, j * AIRFIELD_TILE, strip_rotation(frame)
            );
        }
    }

    const shelter_sign = random.choice([-1, 1]);
    const shelter_across = shelter_sign * (AIRFIELD_HALF_WIDE - 120);
    const shelters: number[][] = [];
    let along = -AIRFIELD_HALF_LONG + 800;
    let placed = 0;
    const want = random.randint(5, 8);
    while (placed < want && along < AIRFIELD_HALF_LONG - 600) {
        const jitter_along = along + random.randint(-70, 70);
        const jitter_across = shelter_across + shelter_sign * random.randint(-40, 80);
        if (try_solid(
            frame, "soviet_log_shelter", "log shelter",
            jitter_along, jitter_across, revetment_rotation(frame, shelter_sign)
        )) {
            shelters.push([jitter_along, jitter_across]);
            if (random.random() < 0.7) {
                add_object(
                    frame, "camo_net", "camo net",
                    jitter_along, jitter_across, random.choice(TILE_ROTS)
                );
            }
            place_trees_behind(frame, jitter_along, jitter_across, random.randint(2, 5));
            scatter_clutter(
                frame, "german_mg_ammo_can", "ammo can",
                jitter_along, jitter_across - shelter_sign * 220, random.randint(1, 3), 60
            );
            placed += 1;
        }
        along += random.randint(1100, 1600);
    }

    const dugout_across = shelter_sign * (AIRFIELD_HALF_WIDE + 720);
    for (let i = 0; i < random.randint(3, 5); i++) {
        try_solid(
            frame, "turf_dugout", "turf dugout",
            -1200 + i * 700 + random.randint(-50, 50),
            dugout_across,
            building_rotation(frame, -shelter_sign)
        );
    }

    add_object(
        frame, "landing_t", "landing T",
        AIRFIELD_HALF_LONG - 480, -shelter_sign * 180, frame.heading
    );
    place_light_flak(frame, random.randint(2, 3));
    place_slit_trenches(frame, random.randint(2, 4), -shelter_sign * (AIRFIELD_HALF_WIDE + 200));
    place_dumps(frame, shelter_sign);

    add_world_area(frame, "airport", 0, 0);
    add_world_area(
        frame, "shelters",
        shelters.length > 0 ? shelters[0][0] : 0,
        shelter_across
    );
    add_world_area(
        frame, "dispersal",
        shelters.length > 1 ? shelters[shelters.length - 1][0] : 1200,
        shelter_across
    );
    add_world_area(frame, "dugouts", 0, dugout_across);
    add_world_area(frame, "strip end", AIRFIELD_HALF_LONG - 480, 0);
}

export function generate_map_area_airport(
    world_coords: any, name: any, defending_faction: any = null, forced_type: any = null
): any[] {
    const field_type: AirfieldType = forced_type === "luftwaffe_forward"
        || forced_type === "fliegerhorst"
        || forced_type === "soviet_strip"
        ? forced_type
        : pick_airfield_type(defending_faction);

    const frame: FieldFrame = {
        origin: [world_coords[0], world_coords[1]],
        heading: random.choice([0, 90]),
        objects: [],
        solids: [],
        field_type: field_type,
        soviet_bombs: field_type === "soviet_strip",
    };

    if (field_type === "fliegerhorst") {
        generate_fliegerhorst(frame);
    } else if (field_type === "soviet_strip") {
        generate_soviet_strip(frame);
    } else {
        generate_luftwaffe_forward(frame);
    }

    // Keep the caller-facing area name on the primary airport marker.
    for (let i = 0; i < frame.objects.length; i++) {
        if (
            frame.objects[i].world_builder_identity === "world_area_airport"
            && frame.objects[i].name === "airport"
        ) {
            frame.objects[i].name = name;
            break;
        }
    }
    return frame.objects;
}

function boxes_overlap(a: AirportBox, b: AirportBox): boolean {
    return !(a.max_x < b.min_x || b.max_x < a.min_x || a.max_y < b.min_y || b.max_y < a.min_y);
}

function merge_box(a: AirportBox, b: AirportBox): AirportBox {
    return {
        min_x: Math.min(a.min_x, b.min_x),
        min_y: Math.min(a.min_y, b.min_y),
        max_x: Math.max(a.max_x, b.max_x),
        max_y: Math.max(a.max_y, b.max_y),
    };
}

export function collect_airport_boxes(map_objects: any[]): AirportBox[] {
    const airports = [];
    for (let i = 0; i < map_objects.length; i++) {
        if (map_objects[i].world_builder_identity === "world_area_airport") {
            airports.push(map_objects[i]);
        }
    }
    const raw: AirportBox[] = [];
    for (let ai = 0; ai < airports.length; ai++) {
        const origin = airports[ai].world_coords;
        let min_x = origin[0];
        let min_y = origin[1];
        let max_x = origin[0];
        let max_y = origin[1];
        let found = false;
        for (let i = 0; i < map_objects.length; i++) {
            const obj = map_objects[i];
            const id = obj.world_builder_identity;
            if (!FOOTPRINT_IDS.has(id) && id !== "world_area_airport") {
                continue;
            }
            if (math_2d.get_distance(obj.world_coords, origin) > 14000) {
                continue;
            }
            const pad = GROUND_IDS.has(id) ? 140 : (SOLID_RADIUS[id] || 80);
            // Dumps sit beyond the landing ground; keep them inside the box.
            const extra = 1600;
            min_x = Math.min(min_x, obj.world_coords[0] - pad - extra);
            min_y = Math.min(min_y, obj.world_coords[1] - pad - extra);
            max_x = Math.max(max_x, obj.world_coords[0] + pad + extra);
            max_y = Math.max(max_y, obj.world_coords[1] + pad + extra);
            found = true;
        }
        if (!found) {
            min_x = origin[0] - AIRFIELD_HALF_LONG;
            max_x = origin[0] + AIRFIELD_HALF_LONG;
            min_y = origin[1] - AIRFIELD_HALF_WIDE;
            max_y = origin[1] + AIRFIELD_HALF_WIDE;
        }
        raw.push({ min_x: min_x, min_y: min_y, max_x: max_x, max_y: max_y });
    }

    const merged: AirportBox[] = [];
    for (let i = 0; i < raw.length; i++) {
        let box = raw[i];
        let absorbed = true;
        while (absorbed) {
            absorbed = false;
            for (let j = 0; j < merged.length; j++) {
                if (boxes_overlap(box, merged[j])) {
                    box = merge_box(box, merged[j]);
                    merged.splice(j, 1);
                    absorbed = true;
                    break;
                }
            }
        }
        merged.push(box);
    }
    return merged;
}

export function airfield_building_side_point(map_objects: any[], box: AirportBox): number[] {
    // Prefer a hangar / shelter / control building as the road join.
    const prefer = [
        "hangar", "hangar_camo", "field_hangar_wooden", "tent_hangar",
        "control_building_brick", "flight_control_hut", "soviet_log_shelter",
        "wooden_barracks_hut",
    ];
    for (let p = 0; p < prefer.length; p++) {
        for (let i = 0; i < map_objects.length; i++) {
            if (map_objects[i].world_builder_identity !== prefer[p]) {
                continue;
            }
            const c = map_objects[i].world_coords;
            if (
                c[0] >= box.min_x - 200 && c[0] <= box.max_x + 200
                && c[1] >= box.min_y - 200 && c[1] <= box.max_y + 200
            ) {
                return [c[0], c[1]];
            }
        }
    }
    return [(box.min_x + box.max_x) / 2, box.max_y];
}
