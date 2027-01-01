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
import * as weather from "./weather.js";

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
    "hangar": 468,
    "hangar_camo": 468,
    "field_hangar_wooden": 746,
    "tent_hangar": 400,
    "wooden_barracks_hut": 435,
    "flight_control_hut": 251,
    "control_building_brick": 335,
    "turf_dugout": 147,
    "soviet_log_shelter": 289,
    "revetment_fighter": 415,
    "revetment_twin": 669,
    "flak_pit_light": 193,
    "flak_pit_heavy": 303,
    "windsock": 110,
    "barbed_wire_fence": 70,
    "55_gallon_drum": 15,
    "german_fuel_can": 10,
    "german_mg_ammo_can": 10,
    "vehicle_fuel_tank": 16,
    "bomb_sc250": 16,
    "bomb_fab100": 16,
    "bomb_fab250": 16,
    "bomb_fab500": 16,
    "crate": 20,
    "small_crate": 20,
    "crate_random_consumables": 20,
    "pinus_sylvestris": 73,
    "betula_pendula": 60,
    "picea_abies": 65,
    "abies_alba": 65,
};

type Solid = { x: number; y: number; r: number; id: string };

type FieldFrame = {
    origin: number[];
    heading: number;
    objects: any[];
    solids: Solid[];
    field_type: AirfieldType;
    soviet_bombs: boolean;
    wind_direction_deg: number | null;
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
            const edge = i === 0 || j === 0
                || i === AIRFIELD_TILES_LONG - 1
                || j === AIRFIELD_TILES_WIDE - 1;
            // Ragged outline: drop some edge tiles and nudge the rest.
            if (edge && random.random() < 0.28) {
                continue;
            }
            const along = (i - half_l + 0.5) * AIRFIELD_TILE
                + (edge ? random.randint(-70, 70) : 0);
            const across = (j - half_w + 0.5) * AIRFIELD_TILE
                + (edge ? random.randint(-70, 70) : 0);
            add_object(frame, pick_mixed(ids), "", along, across, tile_rotation());
        }
    }
    // Blend the field into the surrounding dirt.
    for (let n = 0; n < 46; n++) {
        const side = random.randint(0, 3);
        let along = random.uniform(-AIRFIELD_HALF_LONG, AIRFIELD_HALF_LONG);
        let across = random.uniform(-AIRFIELD_HALF_WIDE, AIRFIELD_HALF_WIDE);
        if (side === 0) {
            across = AIRFIELD_HALF_WIDE + random.randint(40, 280);
        } else if (side === 1) {
            across = -AIRFIELD_HALF_WIDE - random.randint(40, 280);
        } else if (side === 2) {
            along = AIRFIELD_HALF_LONG + random.randint(40, 280);
        } else {
            along = -AIRFIELD_HALF_LONG - random.randint(40, 280);
        }
        if (random.random() < 0.55) {
            add_object(frame, pick_mixed(ids), "", along, across, tile_rotation());
        } else {
            add_object(
                frame, random.random() < 0.7 ? "grass_tuft" : "meadow_patch",
                "", along, across, random.randint(0, 359)
            );
        }
    }
}

function strip_rotation(frame: FieldFrame): number {
    // Worn-track ruts run along sprite +Y. At rotation 0 that axis is world
    // +Y, so a runway along the field heading needs a quarter turn.
    return math_2d.get_normalized_angle(
        frame.heading - 90 + random.choice([0, 180])
    );
}

function track_rotation_along(dx: number, dy: number): number {
    // Align sprite +Y ruts with the path direction.
    const angle = Math.atan2(dx, dy) * 180 / Math.PI;
    return math_2d.get_normalized_angle(angle + random.choice([0, 180]));
}

export function sprite_plus_y_world(rotation: number): number[] {
    // Sprite +Y is the door / revetment opening. Local offset is [1, 0]
    // after the sprite-to-local swap, then the game rotation is applied.
    return math_2d.get_vector_rotation([1, 0], rotation);
}

function rotation_facing_field(frame: FieldFrame, along: number, across: number, jitter: number): number {
    const pos = local_to_world(frame.origin, frame.heading, along, across);
    const dx = frame.origin[0] - pos[0];
    const dy = frame.origin[1] - pos[1];
    // sprite +Y lands on world [sin(r), cos(r)].
    const angle = Math.atan2(dx, dy) * 180 / Math.PI;
    return math_2d.get_normalized_angle(angle + jitter);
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
        // The last tile has no next point. Use the segment direction so it
        // does not fall back to rotation 0.
        const dir_t = s < steps ? (s + 1) / steps : (s - 1) / steps;
        const ndx = (along0 + (along1 - along0) * dir_t) - along;
        const ndy = (across0 + (across1 - across0) * dir_t) - across;
        const sign = s < steps ? 1 : -1;
        const world_a = local_to_world(frame.origin, frame.heading, along, across);
        const world_b = local_to_world(frame.origin, frame.heading, along + ndx, across + ndy);
        add_object(
            frame, pick_mixed(ids), "", along, across,
            track_rotation_along(
                sign * (world_b[0] - world_a[0]),
                sign * (world_b[1] - world_a[1]),
            )
        );
    }
}

function lay_taxi_curve(
    frame: FieldFrame, ids: string[],
    along0: number, across0: number, along1: number, across1: number
): void {
    const bend = random.uniform(-420, 420);
    const mid_along = (along0 + along1) / 2 + bend;
    const mid_across = (across0 + across1) / 2 + random.uniform(-180, 180);
    lay_taxi(frame, ids, along0, across0, mid_along, mid_across);
    lay_taxi(frame, ids, mid_along, mid_across, along1, across1);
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

function barracks_rotation(frame: FieldFrame): number {
    // Sprite +X maps to [cos(r), -sin(r)]. The runway runs along
    // [cos(heading), sin(heading)], so the hut rotation is the negative heading.
    return math_2d.get_normalized_angle(-frame.heading);
}

function tree_clear(frame: FieldFrame, along: number, across: number): boolean {
    const coords = local_to_world(frame.origin, frame.heading, along, across);
    for (let i = 0; i < frame.solids.length; i++) {
        const other = frame.solids[i];
        const dx = coords[0] - other.x;
        const dy = coords[1] - other.y;
        const need = other.r + 73 + 16;
        if (dx * dx + dy * dy < need * need) {
            return false;
        }
    }
    return true;
}

function place_trees_behind(
    frame: FieldFrame, along: number, across: number, count: number
): void {
    const outward = across >= 0 ? 1 : -1;
    for (let n = 0; n < count; n++) {
        for (let attempt = 0; attempt < 8; attempt++) {
            const t_along = along + random.randint(-180, 180);
            const t_across = across + outward * random.randint(280, 620);
            if (!tree_clear(frame, t_along, t_across)) {
                continue;
            }
            add_object(
                frame,
                random.choice(TREE_IDS),
                "",
                t_along,
                t_across,
                random.randint(0, 359),
            );
            break;
        }
    }
}

function place_tree_belt(frame: FieldFrame, edge_sign: number): void {
    const across = edge_sign * (AIRFIELD_HALF_WIDE + 520);
    for (let along = -AIRFIELD_HALF_LONG - 200; along <= AIRFIELD_HALF_LONG + 200; along += random.randint(140, 260)) {
        const t_across = across + edge_sign * random.randint(-80, 220);
        const t_along = along + random.randint(-40, 40);
        if (!tree_clear(frame, t_along, t_across)) {
            continue;
        }
        // Leave a clear apron on both long sides so the access road can
        // reach the hangar or shelter side without cutting through trees.
        if (Math.abs(t_across) < AIRFIELD_HALF_WIDE + 1400 && Math.abs(t_along) < 900) {
            continue;
        }
        add_object(
            frame, random.choice(TREE_IDS), "", t_along, t_across, random.randint(0, 359)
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
    while (placed.length < count && tries < count * 40) {
        tries += 1;
        const twin = random.random() < twin_chance;
        let identity = twin ? "revetment_twin" : "revetment_fighter";
        const radius = SOLID_RADIUS[identity];
        const set_back = random.random() < 0.35 ? random.randint(80, 260) : 0;
        const jitter_across = edge + edge_sign * (random.randint(-120, 180) + set_back);
        const jitter_along = along + random.randint(-220, 220);
        if (Math.abs(jitter_along) > AIRFIELD_HALF_LONG - 400) {
            along += random.randint(900, 1400);
            continue;
        }
        let placed_here = try_solid(
            frame, identity, identity, jitter_along, jitter_across,
            rotation_facing_field(frame, jitter_along, jitter_across, random.randint(-12, 12))
        );
        if (!placed_here && identity === "revetment_twin") {
            identity = "revetment_fighter";
            placed_here = try_solid(
                frame, identity, identity, jitter_along, jitter_across,
                rotation_facing_field(frame, jitter_along, jitter_across, random.randint(-12, 12))
            );
        }
        if (placed_here) {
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
                jitter_along, jitter_across - edge_sign * (SOLID_RADIUS[identity] + 80), random.randint(1, 3), 70
            );
            if (frame.field_type !== "soviet_strip") {
                scatter_clutter(
                    frame, "german_fuel_can", "fuel can",
                    jitter_along + 80, jitter_across - edge_sign * (SOLID_RADIUS[identity] + 90), random.randint(2, 4), 80
                );
            }
        }
        along += random.randint(780, 2100);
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
                spots[i][0] + SOLID_RADIUS["flak_pit_light"] + 50, spots[i][1], random.randint(2, 4), 50
            );
        }
    }
}

function place_heavy_battery(frame: FieldFrame, along: number, across: number): void {
    const pits = random.randint(4, 6);
    try_solid(
        frame, "flight_control_hut", "fire control post",
        along, across, rotation_facing_field(frame, along, across, 0)
    );
    let placed_pits = 0;
    for (let i = 0; i < pits; i++) {
        let pit_placed = false;
        let ang = (i / pits) * Math.PI * 2;
        let rad = 820;
        for (let attempt = 0; attempt < 8 && !pit_placed; attempt++) {
            ang = ((i + attempt * 0.35) / pits) * Math.PI * 2 + random.uniform(-0.12, 0.12);
            rad = random.uniform(760, 980);
            pit_placed = try_solid(
                frame, "flak_pit_heavy", "heavy flak pit",
                along + Math.cos(ang) * rad,
                across + Math.sin(ang) * rad,
                random.choice(TILE_ROTS),
            );
        }
        if (pit_placed) {
            placed_pits += 1;
        }
        scatter_clutter(
            frame, "german_mg_ammo_can", "ammo can",
            along + Math.cos(ang) * (rad + SOLID_RADIUS["flak_pit_heavy"] + 40),
            across + Math.sin(ang) * (rad + SOLID_RADIUS["flak_pit_heavy"] + 40),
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

function cans_apart(frame: FieldFrame, identity: string, coords: number[]): boolean {
    if (identity !== "german_fuel_can" && identity !== "german_mg_ammo_can") {
        return true;
    }
    const other_id = identity === "german_fuel_can" ? "german_mg_ammo_can" : "german_fuel_can";
    for (let i = 0; i < frame.objects.length; i++) {
        if (frame.objects[i].world_builder_identity !== other_id) {
            continue;
        }
        const dx = coords[0] - frame.objects[i].world_coords[0];
        const dy = coords[1] - frame.objects[i].world_coords[1];
        if (dx * dx + dy * dy < 400 * 400) {
            return false;
        }
    }
    return true;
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
        if (clear && cans_apart(frame, identity, coords)) {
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

function landing_t_heading(frame: FieldFrame): number {
    // Stem points into the wind when weather is known. Otherwise keep the
    // runway heading the layout already used.
    if (frame.wind_direction_deg === null) {
        return frame.heading;
    }
    return weather.landing_t_rotation_deg(frame.wind_direction_deg);
}

function place_control_post(
    frame: FieldFrame, identity: string, along: number, across: number, face_sign: number
): void {
    try_solid(
        frame, identity, identity, along, across, rotation_facing_field(frame, along, across, 0)
    );
    add_object(
        frame, "landing_t", "landing T",
        along + 280, across - face_sign * 220, landing_t_heading(frame)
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
        const along = -900 + i * 1900 + random.randint(-80, 80);
        if (try_solid(
            frame, identity, identity, along, hangar_across,
            rotation_facing_field(frame, along, hangar_across, 0)
        )) {
            hangar_alongs.push(along);
            lay_taxi_curve(frame, TRACK_IDS, along, hangar_sign * 200, along, hangar_across - hangar_sign * 200);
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
            along, barracks_across, barracks_rotation(frame)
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

    const first_count = random.randint(4, 7);
    const disp_a = place_revetments(frame, hangar_sign, first_count, 0.22);
    let disp_b: number[][] = [];
    const room = Math.max(0, 12 - disp_a.length);
    if (room > 0 && random.random() < 0.55) {
        disp_b = place_revetments(frame, -hangar_sign, Math.min(room, random.randint(3, 6)), 0.18);
    } else if (room > 0) {
        disp_b = place_revetments(frame, hangar_sign, Math.min(room, random.randint(2, 5)), 0.18);
    }
    place_tree_belt(frame, hangar_sign);
    if (random.random() < 0.6) {
        place_tree_belt(frame, -hangar_sign);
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
    const hangar_ids = ["hangar", "hangar_camo", "field_hangar_wooden"];
    random.shuffle(hangar_ids);
    const hangar_n = random.randint(2, 4);
    const hangar_alongs: number[] = [];
    for (let i = 0; i < hangar_n; i++) {
        const along = -2400 + i * 2000;
        const curve = Math.sin((i / Math.max(1, hangar_n - 1)) * Math.PI) * 180;
        const identity = hangar_ids[i % hangar_ids.length];
        if (try_solid(
            frame, identity, identity, along, hangar_across + curve,
            rotation_facing_field(frame, along, hangar_across + curve, 0)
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
            lay_taxi_curve(
                frame, TRACK_IDS,
                along, 240, along, hangar_across + curve - 280
            );
        }
    }

    try_solid(
        frame, "control_building_brick", "control building",
        400, hangar_across + 1560, rotation_facing_field(frame, 400, hangar_across + 1560, 0)
    );
    add_object(frame, "landing_t", "landing T", AIRFIELD_HALF_LONG - 500, -200, landing_t_heading(frame));
    try_solid(frame, "windsock", "windsock", AIRFIELD_HALF_LONG - 360, -280, 0);

    const barracks_n = random.randint(3, 5);
    for (let i = 0; i < barracks_n; i++) {
        try_solid(
            frame, "wooden_barracks_hut", "barracks hut",
            -1600 + i * 980, hangar_across + 2300,
            barracks_rotation(frame)
        );
    }

    place_wire(frame, hangar_sign);
    place_wire(frame, -hangar_sign);
    place_tree_belt(frame, -1);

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
        add_object(frame, pick_mixed(TRACK_IDS), "", along, -2 * AIRFIELD_TILE, strip_rotation(frame));
        add_object(frame, pick_mixed(TRACK_IDS), "", along, 2 * AIRFIELD_TILE, strip_rotation(frame));
        for (let j = -1; j <= 1; j++) {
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
            jitter_along, jitter_across, rotation_facing_field(frame, jitter_along, jitter_across, random.randint(-8, 8))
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
                jitter_along, jitter_across - shelter_sign * (SOLID_RADIUS["soviet_log_shelter"] + 80), random.randint(1, 3), 60
            );
            placed += 1;
        }
        along += random.randint(1100, 1600);
    }

    const dugout_across = shelter_sign * (AIRFIELD_HALF_WIDE + 1500);
    for (let i = 0; i < random.randint(3, 5); i++) {
        const dugout_along = -1200 + i * 700 + random.randint(-50, 50);
        try_solid(
            frame, "turf_dugout", "turf dugout",
            dugout_along,
            dugout_across,
            rotation_facing_field(frame, dugout_along, dugout_across, 0)
        );
    }

    add_object(
        frame, "landing_t", "landing T",
        AIRFIELD_HALF_LONG - 480, -shelter_sign * 180, landing_t_heading(frame)
    );
    place_tree_belt(frame, shelter_sign);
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
    world_coords: any, name: any, defending_faction: any = null, forced_type: any = null,
    battle_weather: any = null
): any[] {
    const field_type: AirfieldType = forced_type === "luftwaffe_forward"
        || forced_type === "fliegerhorst"
        || forced_type === "soviet_strip"
        ? forced_type
        : pick_airfield_type(defending_faction);

    let wind_direction_deg: number | null = null;
    if (battle_weather !== null && battle_weather !== undefined
        && battle_weather.wind_direction_deg !== null
        && battle_weather.wind_direction_deg !== undefined) {
        wind_direction_deg = Number(battle_weather.wind_direction_deg);
    }

    const frame: FieldFrame = {
        origin: [world_coords[0], world_coords[1]],
        heading: random.randint(0, 359),
        objects: [],
        solids: [],
        field_type: field_type,
        soviet_bombs: field_type === "soviet_strip",
        wind_direction_deg: wind_direction_deg,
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
            const extra = 700;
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
    // Soviet strips have no hangars, so the road ends on the shelter or dugout side.
    let soviet = false;
    for (let i = 0; i < map_objects.length; i++) {
        const id = map_objects[i].world_builder_identity;
        if (id === "soviet_log_shelter" || id === "turf_dugout") {
            soviet = true;
            break;
        }
    }
    const prefer = soviet
        ? ["turf_dugout", "soviet_log_shelter", "flight_control_hut"]
        : [
            "hangar", "hangar_camo", "field_hangar_wooden", "tent_hangar",
            "control_building_brick", "flight_control_hut", "wooden_barracks_hut",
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
                const cx = (box.min_x + box.max_x) / 2;
                const cy = (box.min_y + box.max_y) / 2;
                let dx = c[0] - cx;
                let dy = c[1] - cy;
                const len = Math.hypot(dx, dy) || 1;
                const push = (SOLID_RADIUS[prefer[p]] || 240) + 620;
                return [c[0] + dx / len * push, c[1] + dy / len * push];
            }
        }
    }
    return [(box.min_x + box.max_x) / 2, box.max_y];
}
