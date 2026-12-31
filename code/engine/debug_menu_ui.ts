/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : layout, catalogs, filtering, and hit-testing for the debug
 * menu overlay. Drawing stays in debug_menu_render.ts.
 */

import { clamp_scroll, default_pill_width, point_in_box } from "./tactical_ui.js";
import { NOT_FINISHED_VEHICLES } from "./object_defs/vehicles/register_vehicles.js";

export const DEBUG_TABS = [
    ["1", "actions", "Actions"],
    ["2", "vehicles", "Vehicles"],
    ["3", "weapons", "Weapons"],
    ["4", "buildings", "Buildings & Terrain"],
    ["5", "misc", "Misc"],
];

export const VEHICLE_FILTERS = [
    ["all", "All"],
    ["german", "German"],
    ["soviet", "Soviet"],
    ["american", "American"],
    ["british", "British"],
    ["wip", "WIP"],
    ["other", "Other"],
];

export const ACTION_CARDS = [
    {
        id: "toggle_debug",
        title: "Toggle Debug Mode",
        detail: "Show FPS, object counts, and the debug HUD",
        status_key: "debug",
    },
    {
        id: "toggle_hits",
        title: "Toggle Hit Markers",
        detail: "Show or hide impact markers on the map",
        status_key: "hits",
    },
    {
        id: "toggle_aar",
        title: "Toggle AAR Mode",
        detail: "Automatic after-action screenshots",
        status_key: "aar",
    },
    {
        id: "radio_comms",
        title: "Send Radio Comms Check",
        detail: "Ping every tactical AI radio channel",
        status_key: null,
    },
    {
        id: "self_debug",
        title: "Start Self-Debug",
        detail: "Run the world self-debug report",
        status_key: null,
    },
    {
        id: "kill_humans",
        title: "Kill All Non-Player Humans",
        detail: "Drop every AI soldier except the player",
        status_key: null,
    },
    {
        id: "print_squads",
        title: "Print Squad Info",
        detail: "Write squad radio and member counts to the console",
        status_key: null,
    },
    {
        id: "empty_fuel",
        title: "Empty Fuel Tanks",
        detail: "Drain the player vehicle tanks",
        status_key: "vehicle",
    },
];

export const WEAPON_SPAWNS = [
    {
        id: "kampfpistole",
        title: "Kampfpistole",
        detail: "kampfpistole + 2 magazines",
        items: [
            { kind: "kampfpistole", dx: 50 },
            { kind: "kampfpistole_magazine", dx: 50 },
            { kind: "kampfpistole_magazine", dx: 50 },
        ],
    },
    {
        id: "panzerschreck",
        title: "Panzerschreck",
        detail: "panzerschreck + 3 magazines",
        items: [
            { kind: "panzerschreck", dx: 50 },
            { kind: "panzerschreck_magazine", dx: 50 },
            { kind: "panzerschreck_magazine", dx: 50 },
            { kind: "panzerschreck_magazine", dx: 50 },
        ],
    },
    {
        id: "panzerfaust_60",
        title: "Panzerfaust 60",
        detail: "panzerfaust_60",
        items: [{ kind: "panzerfaust_60", dx: 50 }],
    },
    {
        id: "molotov_cocktail",
        title: "Molotov Cocktail",
        detail: "molotov_cocktail",
        items: [{ kind: "molotov_cocktail", dx: 50 }],
    },
    {
        id: "mg42",
        title: "MG42",
        detail: "mg42 + 3 mg34_belt",
        items: [
            { kind: "mg42", dx: 50 },
            { kind: "mg34_belt", dx: 50 },
            { kind: "mg34_belt", dx: 50 },
            { kind: "mg34_belt", dx: 50 },
        ],
    },
    {
        id: "ptrs_41",
        title: "PTRS-41",
        detail: "ptrs_41",
        items: [{ kind: "ptrs_41", dx: 50 }],
    },
    {
        id: "rpg43",
        title: "RPG-43",
        detail: "rpg43",
        items: [{ kind: "rpg43", dx: 50 }],
    },
];

export const BUILDING_SPAWNS = [
    { id: "wooden_cottage", title: "Wooden Cottage", identity: "wooden_cottage", dx: 80 },
    { id: "village_house", title: "Village House", identity: "village_house", dx: 90 },
    { id: "barn", title: "Barn", identity: "barn", dx: 110 },
    { id: "townhouse_l", title: "Townhouse L", identity: "townhouse_l", dx: 110 },
    { id: "village_church", title: "Village Church", identity: "village_church", dx: 130 },
    { id: "ruined_house", title: "Ruined House", identity: "ruined_house", dx: 90 },
    { id: "hangar", title: "Hangar", identity: "hangar", dx: 160 },
    { id: "hangar_camo", title: "Camo Hangar", identity: "hangar_camo", dx: 160 },
    { id: "field_hangar_wooden", title: "Wooden Field Hangar", identity: "field_hangar_wooden", dx: 220 },
    { id: "tent_hangar", title: "Tent Hangar", identity: "tent_hangar", dx: 180 },
    { id: "wooden_barracks_hut", title: "Barracks Hut", identity: "wooden_barracks_hut", dx: 180 },
    { id: "flight_control_hut", title: "Flight Control Hut", identity: "flight_control_hut", dx: 140 },
    { id: "control_building_brick", title: "Brick Control Building", identity: "control_building_brick", dx: 160 },
    { id: "turf_dugout", title: "Turf Dugout", identity: "turf_dugout", dx: 90 },
    { id: "factory_hall", title: "Factory Hall", identity: "factory_hall", dx: 200 },
    { id: "machine_shop", title: "Machine Shop", identity: "machine_shop", dx: 160 },
    { id: "freight_depot", title: "Freight Depot", identity: "freight_depot", dx: 180 },
    { id: "grain_mill", title: "Grain Mill", identity: "grain_mill", dx: 170 },
    { id: "ruined_factory", title: "Ruined Factory", identity: "ruined_factory", dx: 180 },
];

export const TREE_SPAWNS = [
    { id: "pinus_sylvestris", title: "Scots Pine", identity: "pinus_sylvestris", dx: 40 },
    { id: "betula_pendula", title: "Silver Birch", identity: "betula_pendula", dx: 40 },
    { id: "picea_abies", title: "Norway Spruce", identity: "picea_abies", dx: 40 },
    { id: "quercus_robur", title: "Pedunculate Oak", identity: "quercus_robur", dx: 40 },
    { id: "populus_tremula", title: "Eurasian Aspen", identity: "populus_tremula", dx: 40 },
    { id: "quercus_robur_dead", title: "Dead Oak", identity: "quercus_robur_dead", dx: 40 },
    { id: "pinus_sylvestris_dead", title: "Dead Pine", identity: "pinus_sylvestris_dead", dx: 40 },
    { id: "abies_alba", title: "Silver Fir", identity: "abies_alba", dx: 40 },
];

export const FIELD_SPAWNS = [
    { id: "field_plowed", title: "Plowed Field", identity: "field_plowed", dx: 80 },
    { id: "field_stubble", title: "Stubble Field", identity: "field_stubble", dx: 80 },
    { id: "field_pasture", title: "Pasture", identity: "field_pasture", dx: 80 },
    { id: "wooden_fence", title: "Wooden Fence", identity: "wooden_fence", dx: 50 },
    { id: "barbed_wire_fence", title: "Barbed Wire Fence", identity: "barbed_wire_fence", dx: 50 },
    { id: "haystack", title: "Haystack", identity: "haystack", dx: 40 },
];

export const GROUND_SPAWNS = [
    { id: "forest_floor", title: "Forest Floor", identity: "forest_floor", dx: 80 },
    { id: "forest_duff", title: "Forest Duff", identity: "forest_duff", dx: 80 },
    { id: "meadow_patch", title: "Meadow Patch", identity: "meadow_patch", dx: 80 },
    { id: "grass_tuft", title: "Grass Tuft", identity: "grass_tuft", dx: 40 },
    { id: "low_scrub", title: "Low Scrub", identity: "low_scrub", dx: 40 },
    { id: "airfield_grass", title: "Airfield Grass", identity: "airfield_grass", dx: 140 },
    { id: "airfield_grass_b", title: "Airfield Grass B", identity: "airfield_grass_b", dx: 140 },
    { id: "airfield_grass_c", title: "Airfield Grass C", identity: "airfield_grass_c", dx: 140 },
    { id: "airfield_worn_track", title: "Worn Track", identity: "airfield_worn_track", dx: 140 },
    { id: "airfield_worn_track_b", title: "Worn Track B", identity: "airfield_worn_track_b", dx: 140 },
    { id: "airfield_worn_track_c", title: "Worn Track C", identity: "airfield_worn_track_c", dx: 140 },
    { id: "airfield_gravel", title: "Airfield Gravel", identity: "airfield_gravel", dx: 140 },
    { id: "airfield_gravel_b", title: "Airfield Gravel B", identity: "airfield_gravel_b", dx: 140 },
    { id: "airfield_gravel_c", title: "Airfield Gravel C", identity: "airfield_gravel_c", dx: 140 },
];

export const AIRFIELD_SPAWNS = [
    { id: "revetment_fighter", title: "Fighter Revetment", identity: "revetment_fighter", dx: 160 },
    { id: "revetment_twin", title: "Twin Revetment", identity: "revetment_twin", dx: 220 },
    { id: "camo_net", title: "Camo Net", identity: "camo_net", dx: 140 },
    { id: "landing_t", title: "Landing T", identity: "landing_t", dx: 80 },
    { id: "windsock", title: "Windsock", identity: "windsock", dx: 60 },
    { id: "flak_pit_light", title: "Light Flak Pit", identity: "flak_pit_light", dx: 90 },
    { id: "flak_pit_heavy", title: "Heavy Flak Pit", identity: "flak_pit_heavy", dx: 120 },
    { id: "slit_trench", title: "Slit Trench", identity: "slit_trench", dx: 90 },
    { id: "soviet_log_shelter", title: "Soviet Log Shelter", identity: "soviet_log_shelter", dx: 140 },
];

export const MISC_SPAWNS = [
    {
        id: "dani",
        title: "Dani",
        detail: "dani",
        items: [{ kind: "dani", dx: 40 }],
    },
    {
        id: "feldfunk",
        title: "Feldfunk Radio",
        detail: "radio_feldfu_b + charger",
        items: [
            { kind: "radio_feldfu_b", dx: 40 },
            { kind: "feldfunk_battery_charger", dx: 60 },
        ],
    },
    {
        id: "pickle_jar",
        title: "Pickle Jar",
        detail: "pickle_jar",
        items: [{ kind: "pickle_jar", dx: 40 }],
    },
    {
        id: "vodka",
        title: "Vodka",
        detail: "vodka",
        items: [{ kind: "vodka", dx: 40 }],
    },
    {
        id: "hangar",
        title: "Hangar",
        detail: "hangar",
        items: [{ kind: "hangar", dx: 40 }],
    },
    {
        id: "landing_t",
        title: "Landing T",
        detail: "landing_t",
        items: [{ kind: "landing_t", dx: 40 }],
    },
    {
        id: "windsock",
        title: "Windsock",
        detail: "windsock",
        items: [{ kind: "windsock", dx: 40 }],
    },
    {
        id: "concrete_runway",
        title: "Airfield Strip",
        detail: "mixed grass and worn-track tiles",
        items: [],
        special: "runway",
    },
    {
        id: "german_fuel_can",
        title: "German Fuel Can",
        detail: "german_fuel_can",
        items: [{ kind: "german_fuel_can", dx: 40, rotation: 0 }],
    },
    {
        id: "grid_50_foot",
        title: "50 Foot Grid",
        detail: "grid_50_foot at player position",
        items: [{ kind: "grid_50_foot", dx: 0, rotation: 0 }],
    },
];

export const BUILDING_SECTIONS = [
    { id: "buildings", title: "BUILDINGS", items: BUILDING_SPAWNS },
    { id: "trees", title: "TREES", items: TREE_SPAWNS },
    { id: "fields", title: "FIELDS", items: FIELD_SPAWNS },
    { id: "ground", title: "GROUND", items: GROUND_SPAWNS },
    { id: "airfield", title: "AIRFIELD", items: AIRFIELD_SPAWNS },
];

export function nation_from_identity(identity: any): string {
    const text = identity == null ? "" : String(identity);
    if (text.indexOf("german_") === 0) {
        return "german";
    }
    if (text.indexOf("soviet_") === 0) {
        return "soviet";
    }
    if (text.indexOf("american_") === 0) {
        return "american";
    }
    if (text.indexOf("british_") === 0) {
        return "british";
    }
    return "other";
}

export function nation_label(nation: any): string {
    const text = nation == null ? "" : String(nation);
    if (text === "german") {
        return "GERMAN";
    }
    if (text === "soviet") {
        return "SOVIET";
    }
    if (text === "american") {
        return "AMERICAN";
    }
    if (text === "british") {
        return "BRITISH";
    }
    return "OTHER";
}

export function is_base_hull(identity: any): boolean {
    const text = identity == null ? "" : String(identity);
    return text.length > 5 && text.slice(-5) === "_base";
}

export function is_wip_vehicle(identity: any, wip_list: any = NOT_FINISHED_VEHICLES): boolean {
    const text = identity == null ? "" : String(identity);
    const source = Array.isArray(wip_list) ? wip_list : [];
    return source.indexOf(text) !== -1;
}

export function vehicle_spawn_dx(identity: any): number {
    if (String(identity) === "german_smg42") {
        return 0;
    }
    return 50;
}

export function filter_vehicle_catalog(
    catalog: any[],
    filter: any,
    show_bases: boolean = false
): any[] {
    const source = Array.isArray(catalog) ? catalog : [];
    const key = filter == null ? "all" : String(filter);
    const rows = [];
    for (const entry of source) {
        if (entry == null) {
            continue;
        }
        if (!show_bases && entry.is_base) {
            continue;
        }
        if (key === "all") {
            rows.push(entry);
            continue;
        }
        if (key === "wip") {
            if (entry.wip) {
                rows.push(entry);
            }
            continue;
        }
        if (entry.nation === key) {
            rows.push(entry);
        }
    }
    return rows;
}

export function layout_debug_menu(width: any, height: any, measure: any = null): any {
    const w = Math.max(640, Number(width) || 1280);
    const h = Math.max(480, Number(height) || 720);
    const margin = 12;
    const gap = 8;
    const header_h = 62;
    const toast_h = 32;
    const measure_fn = typeof measure === "function" ? measure : default_pill_width;
    const header = { x: 0, y: 0, w: w, h: header_h };
    const close_label = "[Esc] Close";
    const close_w = measure_fn(close_label);
    const close = {
        x: w - 16 - close_w,
        y: 16,
        w: close_w,
        h: 22,
    };
    const tabs = [];
    let tab_x = 16;
    const tab_y = 32;
    for (const tab of DEBUG_TABS) {
        const label = "[" + tab[0] + "] " + tab[2];
        const tab_w = measure_fn(label);
        tabs.push({
            id: tab[1],
            key: tab[0],
            label: label,
            x: tab_x,
            y: tab_y,
            w: tab_w,
            h: 22,
        });
        tab_x += tab_w + 6;
    }
    const content = {
        x: margin,
        y: header_h + gap,
        w: w - margin * 2,
        h: Math.max(160, h - header_h - gap - toast_h - margin - gap),
    };
    const toast = {
        x: margin,
        y: h - margin - toast_h,
        w: w - margin * 2,
        h: toast_h,
    };
    return {
        width: w,
        height: h,
        margin: margin,
        gap: gap,
        header: header,
        close: close,
        tabs: tabs,
        content: content,
        toast: toast,
    };
}

export function layout_filter_pills(content: any, measure: any = null): any[] {
    const measure_fn = typeof measure === "function" ? measure : default_pill_width;
    const pills = [];
    let x = content.x;
    const y = content.y;
    for (const filter of VEHICLE_FILTERS) {
        const w = measure_fn(filter[1]);
        pills.push({
            id: filter[0],
            label: filter[1],
            x: x,
            y: y,
            w: w,
            h: 22,
        });
        x += w + 6;
    }
    const bases_label = "Show bases";
    const bases_w = measure_fn(bases_label);
    pills.push({
        id: "show_bases",
        label: bases_label,
        x: x,
        y: y,
        w: bases_w,
        h: 22,
    });
    return pills;
}

export function grid_columns(width: any): number {
    const w = Number(width) || 0;
    if (w >= 980) {
        return 3;
    }
    return 2;
}

export function layout_card_grid(
    items: any[],
    viewport: any,
    card_h: number = 72,
    gap: number = 8
): any {
    const source = Array.isArray(items) ? items : [];
    const columns = grid_columns(viewport.w);
    const card_w = Math.max(
        180,
        Math.floor((viewport.w - gap * Math.max(0, columns - 1)) / Math.max(1, columns))
    );
    const cards = [];
    for (let i = 0; i < source.length; i++) {
        const col = i % columns;
        const row = Math.floor(i / columns);
        cards.push({
            index: i,
            item: source[i],
            x: viewport.x + col * (card_w + gap),
            y: viewport.y + row * (card_h + gap),
            w: card_w,
            h: card_h,
        });
    }
    const rows = source.length === 0 ? 0 : Math.ceil(source.length / columns);
    const content_height = rows === 0 ? 0 : rows * card_h + Math.max(0, rows - 1) * gap;
    return {
        columns: columns,
        card_w: card_w,
        card_h: card_h,
        gap: gap,
        cards: cards,
        content_height: content_height,
        scrollable: content_height > viewport.h,
    };
}

export function layout_sectioned_cards(
    sections: any[],
    viewport: any,
    card_h: number = 64,
    gap: number = 8
): any {
    const source = Array.isArray(sections) ? sections : [];
    const cards = [];
    const headers = [];
    let y = viewport.y;
    for (const section of source) {
        headers.push({
            id: section.id,
            title: section.title,
            x: viewport.x,
            y: y,
            w: viewport.w,
            h: 22,
        });
        y += 26;
        const inner = {
            x: viewport.x,
            y: y,
            w: viewport.w,
            h: viewport.h,
        };
        const grid = layout_card_grid(section.items, inner, card_h, gap);
        for (const card of grid.cards) {
            cards.push({
                ...card,
                section: section.id,
            });
        }
        y += grid.content_height + 12;
    }
    const content_height = Math.max(0, y - viewport.y);
    return {
        headers: headers,
        cards: cards,
        content_height: content_height,
        scrollable: content_height > viewport.h,
    };
}

export function hit_test_targets(targets: any[], x: any, y: any): any {
    const source = Array.isArray(targets) ? targets : [];
    for (let i = source.length - 1; i >= 0; i--) {
        if (point_in_box(x, y, source[i])) {
            return source[i];
        }
    }
    return null;
}

export function scrolled_box(box: any, scroll: any): any {
    return {
        ...box,
        y: box.y - (Number(scroll) || 0),
    };
}

export function box_fully_visible(box: any, viewport: any, pad: number = 0): boolean {
    if (box == null || viewport == null) {
        return false;
    }
    const inset = Math.max(0, Number(pad) || 0);
    return (
        box.y >= viewport.y + inset
        && box.y + box.h <= viewport.y + viewport.h - inset
    );
}

export function box_intersects_viewport(box: any, viewport: any): boolean {
    if (box == null || viewport == null) {
        return false;
    }
    return !(
        box.y + box.h <= viewport.y
        || box.y >= viewport.y + viewport.h
        || box.x + box.w <= viewport.x
        || box.x >= viewport.x + viewport.w
    );
}

export function clip_box_to_viewport(box: any, viewport: any): any {
    if (!box_intersects_viewport(box, viewport)) {
        return null;
    }
    const x = Math.max(box.x, viewport.x);
    const y = Math.max(box.y, viewport.y);
    const right = Math.min(box.x + box.w, viewport.x + viewport.w);
    const bottom = Math.min(box.y + box.h, viewport.y + viewport.h);
    return {
        ...box,
        x: x,
        y: y,
        w: Math.max(0, right - x),
        h: Math.max(0, bottom - y),
    };
}

export function clamp_debug_scroll(scroll: any, content_height: any, viewport_height: any): number {
    return clamp_scroll(scroll, content_height, viewport_height);
}

export { point_in_box };
