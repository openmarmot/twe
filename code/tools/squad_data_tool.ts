/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Review tool for the squad_data table in data/game_data.ts.
 * Reads rows only. It does not spawn objects and it does not write the tables.
 *
 * members is a comma list of world_builder identities. Those are not foreign
 * keys. The tool reads engine/object_defs so a soldier or vehicle can be shown
 * with the name and weapons from its definition.
 *
 * A name ending in " camo" plus an optional number is a skin. Quick battle rolls
 * the base squad, then picks a skin. This tool still lists the skin rows.
 *
 * scenario_data stores squads as "Name:count" in german_squads and soviet_squads.
 * Those counts are shown on the selected squad.
 *
 * Usage (from the repo root, code/, or code/tools/):
 *     node ts_build/code/tools/squad_data_tool.js
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { dict_get, py_floordiv, py_int } from "../ts_compat/python_semantics.js";
import { py_bool, py_eq, py_in, py_list_remove, py_sort_inplace, py_sorted, py_str, py_sum, PyError } from "../ts_compat/py_runtime.js";
import { pygame, pump_frames } from "../ts_compat/tools_pygame.js";
import * as sqlite3 from "../ts_compat/tools_db.js";
import {
    SQUAD_FIELDS,
    attach_source_lines,
    clone_row,
    collect_row_changes,
    snippet_for_rows,
} from "./game_data_patcher.js";
import { is_browser, point_in_rect, url_object_name } from "./data_tool_studio.js";

// hide the pygame startup line. this has to be set before pygame is imported.
// ESM evaluates imports first, so tools_pygame.ts sets the variable.

export const SCREEN_W = 1440;
export const SCREEN_H = 960;
export const MARGIN = 12;
export const TOP_H = 86;
export const DETAIL_H = 188;
export const HELP_H = 22;
export const BODY_Y = MARGIN + TOP_H + 8;
export const BODY_H = SCREEN_H - BODY_Y - DETAIL_H - HELP_H - 16;
export const DETAIL_Y = BODY_Y + BODY_H + 8;
export const LIST_W = 640;
export const LIST_HEADER_H = 28;
export const TABLE_HEADER_H = 28;
export const LIST_ROW_H = 24;
export const TABLE_ROW_H = 22;
export const MAX_COMPARE = 8;

export const BG = [236, 233, 226];
export const PANEL = [252, 251, 247];
export const INK = [42, 40, 36];
export const MUTED = [110, 104, 96];
export const LINE = [196, 190, 180];
export const ACCENT = [36, 72, 112];
export const WARN = [140, 72, 24];
export const FOCUS = [255, 244, 214];
export const WHITE = [255, 255, 255];
export const BAR_1944 = [36, 72, 112];
export const BAR_1945 = [148, 92, 48];
export const SOLDIER_COLOR = [86, 108, 86];
export const VEHICLE_COLOR = [36, 72, 112];

export const PLOT_COLORS = [
    [31, 119, 180],
    [214, 39, 40],
    [44, 160, 44],
    [230, 120, 14],
    [148, 103, 189],
    [140, 86, 75],
    [190, 70, 150],
    [16, 150, 166],
];

export const FACTION_COLOR: any = {
    'german': [64, 88, 62],
    'soviet': [148, 64, 52],
    'civilian': [120, 104, 64],
    'american': [48, 84, 130],
};

// same buckets create_random_battlegroup spends points on
export const CATEGORY_TYPES: any = {
    'infantry': ['infantry', 'motorized_infantry', 'mechanized_infantry'],
    'tanks': ['tank'],
    'antitank': ['antitank_vehicle', 'antitank_infantry', 'towed_antitank'],
    'support': ['medic', 'mechanic', 'sniper', 'infantry radio', 'mg'],
    'vehicles': ['fire_support_vehicle', 'towed_antiair', 'recon'],
    'artillery': ['artillery'],
    'command': ['command'],
};

export const CATEGORY_ORDER = [
    'all',
    'infantry',
    'tanks',
    'antitank',
    'support',
    'vehicles',
    'artillery',
    'command',
    'other',
];

export const REQUIRED_COLUMNS = [
    'faction',
    'name',
    'type',
    'cost',
    'members',
    'chance_1944',
    'chance_1945',
];

const REGISTER_RE = "(?:@)?register_object\\(\\s*[\"']([^\"']+)[\"']\\s*\\)";
const NAME_LITERAL_RE = "z\\.name\\s*=\\s*[\"']([^\"']*)[\"']";
const LOADOUT_RE = "add_standard_loadout\\(\\s*\\w+\\s*,\\s*\\w+\\s*,\\s*[\"']([^\"']+)[\"']\\s*\\)";
const FLAG_RE = "z\\.(is_human|is_vehicle|is_airplane)\\s*=\\s*(?:True|true)";

function re_search(source: string, text: string): RegExpExecArray | null {
    return new RegExp(source).exec(text);
}

function re_findall(source: string, text: string): string[] {
    const re = new RegExp(source, "g");
    const found = [];
    let match = re.exec(text);
    while (match !== null) {
        found.push(match.length > 1 ? match[1] : match[0]);
        if (match[0].length === 0) {
            re.lastIndex += 1;
        }
        match = re.exec(text);
    }
    return found;
}

function re_split(source: string, text: string): string[] {
    return text.split(new RegExp(source, "g"));
}

// Node's readdirSync sorts. Python os.walk uses directory order. opendir
// returns that order, and a caller can prune dirnames before the walk descends.
function* os_walk(folder: string): Generator<[string, string[], string[]]> {
    const handle = fs.opendirSync(folder);
    const dirs: string[] = [];
    const files: string[] = [];
    let entry = handle.readSync();
    while (entry !== null) {
        if (entry.isDirectory()) {
            dirs.push(entry.name);
        } else if (entry.isFile()) {
            files.push(entry.name);
        }
        entry = handle.readSync();
    }
    handle.closeSync();
    yield [folder, dirs, files];
    const children = dirs.slice();
    for (let i = 0; i < children.length; i++) {
        yield* os_walk(path.join(folder, children[i]));
    }
}

function read_text(file_path: string): string {
    const bytes = fs.readFileSync(file_path);
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function char_is_upper(character: string): boolean {
    return character !== character.toLowerCase() && character === character.toUpperCase();
}

function text_isdigit(text: string): boolean {
    if (text.length === 0) {
        return false;
    }
    for (const character of text) {
        if (character < "0" || character > "9") {
            return false;
        }
    }
    return true;
}

function is_python_int(value: any): boolean {
    // bool is a subclass of int. JS has one number type; sqlite INTEGER
    // values arrive as integrals, which is what isinstance(value, int) sees.
    if (typeof value === "boolean") {
        return true;
    }
    return typeof value === "number" && Number.isInteger(value);
}

function dict_equal(left: any, right: any): boolean {
    const left_keys = Object.keys(left);
    const right_keys = Object.keys(right);
    if (left_keys.length !== right_keys.length) {
        return false;
    }
    for (let i = 0; i < left_keys.length; i++) {
        const key = left_keys[i];
        if (!Object.prototype.hasOwnProperty.call(right, key) || left[key] !== right[key]) {
            return false;
        }
    }
    return true;
}

// tsc writes this file under ts_build/. The Python __file__ lives in code/tools.
function code_directory(): string {
    let dir = path.dirname(fileURLToPath(import.meta.url));
    for (let i = 0; i < 8; i++) {
        if (fs.existsSync(path.join(dir, "data", "game_data.ts")) && fs.existsSync(path.join(dir, "engine"))) {
            return dir;
        }
        if (fs.existsSync(path.join(dir, "code", "data", "game_data.ts")) && fs.existsSync(path.join(dir, "code", "engine"))) {
            return path.join(dir, "code");
        }
        const parent = path.dirname(dir);
        if (parent === dir) {
            break;
        }
        dir = parent;
    }
    return path.dirname(path.dirname(fileURLToPath(import.meta.url)));
}

// code_directory is above. Python defines it here.

export function database_path(): string {
    // default game_data.ts next to this script's code directory
    return path.join(code_directory(), "data", "game_data.ts");
}

export function object_defs_directory(): string {
    // object definition tree. member identities are registered here
    return path.join(code_directory(), "engine", "object_defs");
}

export function prettify_identity(identity: string): string {
    // german_kar98k -> kar98k, kept readable when a definition has no z.name
    let text = identity;
    const prefixes = ['german_', 'soviet_', 'civilian_', 'american_'];
    for (let i = 0; i < prefixes.length; i++) {
        const prefix = prefixes[i];
        if (text.startsWith(prefix)) {
            const stripped = text.slice(prefix.length);
            // "civilian_man" would become "man". keep the faction in that case
            if (stripped.length >= 4) {
                text = stripped;
            }
            break;
        }
    }
    return text.replace(/_/g, " ");
}

export function camo_base_name(squad_name: string): string | null {
    // base squad when this name is a camo skin, else None
    //
    // same rule as battlegroup_generator.get_camo_base_name
    const marker = " camo";
    const index = squad_name.toLowerCase().indexOf(marker);
    if (index === -1) {
        return null;
    }
    const after = squad_name.slice(index + marker.length);
    if (after === "" || text_isdigit(after)) {
        return squad_name.slice(0, index);
    }
    return null;
}

export function category_for_type(unit_type: string): string {
    // budget bucket used by the quick battle generator
    const categories = Object.keys(CATEGORY_TYPES);
    for (let i = 0; i < categories.length; i++) {
        const category = categories[i];
        if (py_in(CATEGORY_TYPES[category], unit_type)) {
            return category;
        }
    }
    return "other";
}

export function parse_count_list(text: any): any[] {
    // parse "Squad:2, Other:1" into (name, count) pairs
    const entries = [];
    if (text === null || text === undefined) {
        return entries;
    }
    const parts = String(text).split(",");
    for (let i = 0; i < parts.length; i++) {
        let entry = parts[i].trim();
        if (entry === "") {
            continue;
        }
        let name: string;
        let count: number;
        if (py_in(entry, ":")) {
            const split_at = entry.lastIndexOf(":");
            name = entry.slice(0, split_at).trim();
            const count_text = entry.slice(split_at + 1).trim();
            try {
                count = py_int(count_text);
            } catch (err) {
                if (err instanceof PyError && err.kind === "ValueError") {
                    count = 1;
                } else {
                    throw err;
                }
            }
        } else {
            name = entry;
            count = 1;
        }
        if (name === "") {
            continue;
        }
        entries.push([name, count]);
    }
    return entries;
}

export function split_members(text: any): string[] {
    // comma list used by get_squad_map_objects. empties are dropped
    const members = [];
    if (text === null || text === undefined) {
        return members;
    }
    const parts = String(text).split(",");
    for (let i = 0; i < parts.length; i++) {
        const identity = parts[i].trim();
        if (identity === "") {
            continue;
        }
        members.push(identity);
    }
    return members;
}

export function looks_like_display_name(text: any): boolean {
    // a builder argument that is a name rather than an object identity
    if (text === null || text === undefined || text === "") {
        return false;
    }
    if (py_in(text, " ") || py_in(text, ".")) {
        return true;
    }
    for (const character of text) {
        if (char_is_upper(character)) {
            return true;
        }
    }
    return false;
}

export function spawn_identities(body: string): string[] {
    // object types passed to spawn_object, in order
    const found = [];
    let cursor = 0;
    const needle = "spawn_object(";
    while (true) {
        const start = body.indexOf(needle, cursor);
        if (start === -1) {
            return found;
        }
        const window = body.slice(start + needle.length, start + needle.length + 240);
        const match = re_search("[\"']([^\"']+)[\"']", window);
        if (match) {
            found.push(match[1]);
        }
        cursor = start + needle.length;
    }
}

export function return_display_name(body: string): string | null {
    // display name passed into a helper, as in return _create(..., "Sd.Kfz.251/21", ...)
    const start = body.indexOf("return ");
    if (start === -1) {
        return null;
    }
    const window = body.slice(start, start + 500);
    const texts = re_findall("[\"']([^\"']+)[\"']", window);
    for (let i = 0; i < texts.length; i++) {
        const text = texts[i];
        if (looks_like_display_name(text)) {
            return text;
        }
    }
    return null;
}

export function classify_object(item: any): string {
    // soldier, vehicle, weapon, magazine, or other. from the file path and flags
    const file_path = item["file"].replace(/\\/g, "/");
    if (py_in(file_path, "/weapons/magazines/")) {
        return "magazine";
    }
    if (py_in(file_path, "/weapons/")) {
        return "weapon";
    }
    if (py_in(file_path, "/radio/")) {
        return "radio";
    }
    if (py_in(file_path, "/humans/") || py_in(item["flags"], "is_human")) {
        return "soldier";
    }
    if (py_in(file_path, "/vehicles/") || py_in(item["flags"], "is_vehicle") || py_in(item["flags"], "is_airplane")) {
        return "vehicle";
    }
    return "other";
}

export function load_object_index(defs_dir: string): any {
    // map world_builder identity -> display name, kind, gear, skin parent
    //
    // static read of the definition files. nothing is imported or spawned.
    const index: any = {};
    if (fs.existsSync(defs_dir) === false || fs.statSync(defs_dir).isDirectory() === false) {
        console.log("warning: object definitions not found: " + defs_dir);
        return index;
    }

    for (const walked of os_walk(defs_dir)) {
        const dirpath = walked[0];
        const filenames = walked[2];
        for (let f = 0; f < filenames.length; f++) {
            const filename = filenames[f];
            if (filename.endsWith(".ts") === false) {
                continue;
            }
            const file_path = path.join(dirpath, filename);
            const text = read_text(file_path);
            const parts = re_split(REGISTER_RE, text);
            // parts[0] is the preamble. then identity, body, identity, body
            for (let offset = 1; offset < parts.length; offset += 2) {
                const identity = parts[offset];
                const body = offset + 1 < parts.length ? parts[offset + 1] : "";
                const literal = re_search(NAME_LITERAL_RE, body);
                const spawns = spawn_identities(body);
                let parent = null;
                for (let s = 0; s < spawns.length; s++) {
                    const spawned = spawns[s];
                    if (spawned !== identity) {
                        parent = spawned;
                        break;
                    }
                }
                let skin_of = "";
                if (parent && py_in(identity.toLowerCase(), "camo")) {
                    skin_of = parent;
                }
                const item: any = {
                    'identity': identity,
                    'file': path.relative(path.dirname(defs_dir), file_path),
                    'literal_name': literal ? literal[1] : null,
                    'return_name': return_display_name(body),
                    'parent': parent,
                    'skin_of': skin_of,
                    'spawns': spawns,
                    'loadouts': re_findall(LOADOUT_RE, body),
                    'pistol': py_in(body, "add_random_pistol_to_inventory"),
                    'alternatives': re_search("else\\s*[:{]", body) !== null,
                    'flags': re_findall(FLAG_RE, body),
                    'display': null,
                    'kind': 'other',
                    'gear': '',
                };
                if (py_in(index, identity)) {
                    console.log("warning: duplicate object identity " + identity);
                }
                index[identity] = item;
            }
        }
    }

    const identities = Object.keys(index);
    for (let i = 0; i < identities.length; i++) {
        resolve_display(index, identities[i], new Set());
    }
    const items = Object.keys(index);
    for (let i = 0; i < items.length; i++) {
        const item = index[items[i]];
        item["kind"] = classify_object(item);
    }
    for (let i = 0; i < items.length; i++) {
        const item = index[items[i]];
        item["gear"] = gear_text(item, index);
    }
    return index;
}

export function resolve_display(index: any, identity: string, stack: Set<string>): string {
    // fill display. a camo wrapper with no name of its own keeps the parent name
    const item = dict_get(index, identity);
    if (item === null) {
        return prettify_identity(identity);
    }
    if (py_bool(item["display"])) {
        return item["display"];
    }
    if (stack.has(identity)) {
        item["display"] = prettify_identity(identity);
        return item["display"];
    }
    stack.add(identity);
    if (py_bool(item["literal_name"])) {
        item["display"] = item["literal_name"];
    } else if (py_bool(item["return_name"])) {
        item["display"] = item["return_name"];
    } else if (py_bool(item["skin_of"])) {
        item["display"] = resolve_display(index, item["skin_of"], stack);
    } else {
        item["display"] = prettify_identity(identity);
    }
    stack.delete(identity);
    return item["display"];
}

export function gear_label(token: string, index: any): string {
    // loadout or weapon identity -> the name stored on that weapon
    const candidates = [token, token.replace(/-/g, "_"), token.replace(/_/g, "-")];
    for (let i = 0; i < candidates.length; i++) {
        const candidate = candidates[i];
        const item = dict_get(index, candidate);
        if (item !== null && item["kind"] === "weapon") {
            return item["display"].replace(/_/g, " ");
        }
    }
    return token.replace(/_/g, " ");
}

export function gear_text(item: any, index: any): string {
    // weapons and radios carried by a soldier definition. vehicles stay blank
    if (item["kind"] !== "soldier") {
        return "";
    }
    const labels = [];
    for (let i = 0; i < item["loadouts"].length; i++) {
        const token = item["loadouts"][i];
        if (token.startsWith("standard_")) {
            continue;
        }
        let label = gear_label(token, index);
        // the loadout id is sometimes more specific than the weapon's z.name
        // (kar98k_schiessbecher's weapon is still named kar98k)
        const specific = token.replace(/_/g, " ").replace(/-/g, " ");
        if (py_bool(label) && py_in(specific, label) && specific.length > label.length) {
            label = specific;
        }
        if (!py_in(labels, label)) {
            labels.push(label);
        }
    }
    const extras = [];
    for (let i = 0; i < item["spawns"].length; i++) {
        const identity = item["spawns"][i];
        const other = dict_get(index, identity);
        if (other === null) {
            continue;
        }
        if (!py_in(["weapon", "radio"], other["kind"])) {
            continue;
        }
        const label = other["display"];
        if (!py_in(labels, label) && !py_in(extras, label)) {
            extras.push(label);
        }
    }
    if (item["pistol"] && !py_in(labels, "pistol") && !py_in(extras, "pistol")) {
        extras.push("pistol");
    }
    // german_afv_crew_expert picks stg44 or mp40. both loadouts are in the file.
    let text: string;
    if (item["alternatives"] && labels.length > 1) {
        text = labels.join(" or ");
    } else {
        text = labels.join(", ");
    }
    if (py_bool(extras)) {
        const extra_text = extras.join(", ");
        if (py_bool(text)) {
            return text + ", " + extra_text;
        }
        return extra_text;
    }
    return text;
}

export function blank_object(identity: string): any {
    // placeholder when members names an identity with no definition
    return {
        'identity': identity,
        'display': identity,
        'kind': 'missing',
        'gear': '',
        'skin_of': '',
        'file': '',
        'registered': false,
    };
}

export function object_info(index: any, identity: string): any {
    // resolved member, or a missing placeholder
    const item = dict_get(index, identity);
    if (item === null) {
        return blank_object(identity);
    }
    return {
        'identity': identity,
        'display': item["display"],
        'kind': item["kind"],
        'gear': item["gear"],
        'skin_of': item["skin_of"],
        'file': item["file"],
        'registered': true,
    };
}

export function member_groups(members: string[], index: any): any[] {
    // collapse repeats, keep the first-seen order
    const groups = [];
    const position: any = {};
    for (let i = 0; i < members.length; i++) {
        const identity = members[i];
        if (py_in(position, identity)) {
            groups[position[identity]]["count"] += 1;
            continue;
        }
        position[identity] = groups.length;
        groups.push({
            'identity': identity,
            'count': 1,
            'info': object_info(index, identity),
        });
    }
    return groups;
}

export function skin_root(identity: string, index: any): string {
    // follow camo wrappers back to the vehicle they reskin
    const seen = [];
    while (py_bool(identity) && !py_in(seen, identity)) {
        seen.push(identity);
        const item = dict_get(index, identity);
        if (item === null) {
            break;
        }
        const parent = dict_get(item, "skin_of") || "";
        if (parent === "" || parent === identity) {
            break;
        }
        identity = parent;
    }
    return identity;
}

export function same_piece(left_id: string, right_id: string, index: any): boolean {
    // true when two member identities are the same vehicle or a skin of it
    //
    // german_t34_747r and german_t34_747r_camo both spawn the soviet T-34 and
    // only swap the picture. that is a skin, not a different squad.
    if (left_id === right_id) {
        return true;
    }
    if (skin_root(left_id, index) === skin_root(right_id, index)) {
        return true;
    }
    const left = dict_get(index, left_id) || {};
    const right = dict_get(index, right_id) || {};
    if (dict_get(left, "skin_of") === right_id || dict_get(right, "skin_of") === left_id) {
        return true;
    }
    const parent = dict_get(left, "parent") || "";
    if (py_bool(parent) && parent === dict_get(right, "parent")) {
        const shared = dict_get(index, parent);
        if (shared !== null && dict_get(shared, "kind") === "vehicle") {
            return true;
        }
    }
    return false;
}

export function member_difference(members: string[], base_members: string[], index: any): any[] {
    // how a camo squad's members differ from its base squad
    //
    // returns (note, warning). a pure vehicle-skin swap is a note.
    // any other difference is a warning.
    if (py_eq(members, base_members)) {
        return ["same members as the base squad", ""];
    }

    function counts(values: string[]): any {
        const tally: any = {};
        for (let i = 0; i < values.length; i++) {
            const identity = values[i];
            tally[identity] = dict_get(tally, identity, 0) + 1;
        }
        return tally;
    }

    const left = counts(members);
    const right = counts(base_members);
    if (dict_equal(left, right)) {
        return ["same members as the base squad", ""];
    }
    const identities: string[] = [];
    const seen_ids = new Set<string>();
    const joined = Object.keys(left).concat(Object.keys(right));
    for (let i = 0; i < joined.length; i++) {
        const key = joined[i];
        if (!seen_ids.has(key)) {
            seen_ids.add(key);
            identities.push(key);
        }
    }
    const swaps = [];
    // pair identities that are the same vehicle with a different skin
    const consumed: string[] = [];
    const sorted_ids = py_sorted(identities);
    for (let i = 0; i < sorted_ids.length; i++) {
        const identity = sorted_ids[i];
        const gap = dict_get(left, identity, 0) - dict_get(right, identity, 0);
        if (gap === 0 || py_in(consumed, identity)) {
            continue;
        }
        let partner = null;
        for (let o = 0; o < identities.length; o++) {
            const other = identities[o];
            if (other === identity || py_in(consumed, other)) {
                continue;
            }
            const other_gap = dict_get(left, other, 0) - dict_get(right, other, 0);
            if (other_gap === -gap && same_piece(identity, other, index)) {
                partner = other;
                break;
            }
        }
        if (partner === null) {
            const bits = [];
            const changed_ids = py_sorted(identities);
            for (let c = 0; c < changed_ids.length; c++) {
                const changed = changed_ids[c];
                const changed_gap = dict_get(left, changed, 0) - dict_get(right, changed, 0);
                if (changed_gap > 0) {
                    bits.push("+" + changed);
                } else if (changed_gap < 0) {
                    bits.push("-" + changed);
                }
            }
            return ["", "members differ from the base squad: " + bits.join(", ")];
        }
        consumed.push(identity);
        consumed.push(partner);
        if (gap > 0) {
            swaps.push(partner + " -> " + identity);
        } else {
            swaps.push(identity + " -> " + partner);
        }
    }
    if (py_bool(swaps)) {
        return ["vehicle skin: " + swaps.join(", "), ""];
    }
    return ["", "members differ from the base squad"];
}

export function chance_value(row: any, column: string): number {
    const value = dict_get(row, column);
    if (value === null) {
        return 0;
    }
    try {
        return py_int(value);
    } catch (err) {
        if (err instanceof PyError && (err.kind === "TypeError" || err.kind === "ValueError")) {
            return 0;
        }
        throw err;
    }
}

export function load_squads(db_path?: string): any[] {
    // read squad_data and resolve members, camo skins, and scenario use
    const data_path = db_path === undefined ? database_path() : db_path;
    if (fs.existsSync(data_path) === false) {
        console.log("game data not found: " + data_path);
        process.exit(1);
    }

    const index = load_object_index(object_defs_directory());
    const connection = sqlite3.connect(data_path);
    connection.execute("PRAGMA query_only = ON");
    connection.row_factory = sqlite3.Row;
    const cursor = connection.cursor();
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table'");
    const table_rows = cursor.fetchall();
    const tables = [];
    for (let i = 0; i < table_rows.length; i++) {
        tables.push(table_rows[i][0]);
    }
    if (!py_in(tables, "squad_data")) {
        console.log("squad_data table not found in " + data_path);
        connection.close();
        process.exit(1);
    }

    cursor.execute("SELECT * FROM squad_data");
    const columns = [];
    for (let i = 0; i < cursor.description.length; i++) {
        columns.push(cursor.description[i][0]);
    }
    for (let i = 0; i < REQUIRED_COLUMNS.length; i++) {
        const column = REQUIRED_COLUMNS[i];
        if (!py_in(columns, column)) {
            console.log("squad_data is missing column " + column);
            connection.close();
            process.exit(1);
        }
    }

    const raw_rows = [];
    const squad_records = cursor.fetchall();
    for (let r = 0; r < squad_records.length; r++) {
        const record = squad_records[r];
        const item: any = {};
        for (let c = 0; c < columns.length; c++) {
            const column = columns[c];
            item[column] = record[column];
        }
        raw_rows.push(item);
    }

    const scenario_rows = [];
    if (py_in(tables, "scenario_data")) {
        cursor.execute("SELECT * FROM scenario_data ORDER BY sort_order, id");
        const scenario_columns = [];
        for (let i = 0; i < cursor.description.length; i++) {
            scenario_columns.push(cursor.description[i][0]);
        }
        const scenario_records = cursor.fetchall();
        for (let r = 0; r < scenario_records.length; r++) {
            const record = scenario_records[r];
            const scenario: any = {};
            for (let c = 0; c < scenario_columns.length; c++) {
                const column = scenario_columns[c];
                scenario[column] = record[column];
            }
            scenario_rows.push(scenario);
        }
    }
    connection.close();

    const by_name: any = {};
    const seen: any = {};
    for (let i = 0; i < raw_rows.length; i++) {
        const item = raw_rows[i];
        const name = item["name"] || "";
        if (py_in(seen, name)) {
            console.log("warning: duplicate squad name " + name);
        }
        seen[name] = true;
        by_name[name] = item;
    }

    const scenario_use: any = {};
    for (let s = 0; s < scenario_rows.length; s++) {
        const scenario = scenario_rows[s];
        const label = dict_get(scenario, "name") || "";
        const year = dict_get(scenario, "year");
        const sides: any[] = [["german", "german_squads"], ["soviet", "soviet_squads"]];
        for (let side_i = 0; side_i < sides.length; side_i++) {
            const side = sides[side_i][0];
            const column = sides[side_i][1];
            const parsed = parse_count_list(dict_get(scenario, column));
            for (let p = 0; p < parsed.length; p++) {
                const squad_name = parsed[p][0];
                const count = parsed[p][1];
                if (!py_in(by_name, squad_name)) {
                    console.log(
                        "warning: scenario " + label
                        + " lists unknown squad " + squad_name
                    );
                    continue;
                }
                let use = dict_get(scenario_use, squad_name);
                if (use === null) {
                    use = [];
                    scenario_use[squad_name] = use;
                }
                use.push({
                    'scenario': label,
                    'year': year,
                    'side': side,
                    'count': count,
                });
            }
        }
    }

    const rows = [];
    for (let i = 0; i < raw_rows.length; i++) {
        const item = raw_rows[i];
        const name = item["name"] || "";
        const members = split_members(dict_get(item, "members"));
        const groups = member_groups(members, index);
        let soldiers = 0;
        let vehicles = 0;
        let missing = 0;
        for (let g = 0; g < groups.length; g++) {
            const group = groups[g];
            const kind = group["info"]["kind"];
            if (kind === "soldier") {
                soldiers += group["count"];
            } else if (kind === "vehicle") {
                vehicles += group["count"];
            } else if (kind === "missing") {
                missing += group["count"];
                console.log("warning: " + name + " member has no object definition: " + group["identity"]);
            }
        }
        const flags = [];
        const notes = [];
        if (py_eq(members, [])) {
            flags.push("no members");
            console.log("warning: " + name + " has no members");
        }
        const chance_columns = ["chance_1944", "chance_1945"];
        for (let c = 0; c < chance_columns.length; c++) {
            const column = chance_columns[c];
            const value = dict_get(item, column);
            if (value === null || is_python_int(value) === false || value < 0 || value > 100) {
                flags.push(column + " is " + py_str(value));
                console.log("warning: " + name + " " + column + " is " + py_str(value));
            }
        }
        const base = camo_base_name(name);
        const skins = [];
        const other_names = Object.keys(by_name);
        for (let o = 0; o < other_names.length; o++) {
            const other_name = other_names[o];
            if (camo_base_name(other_name) === name) {
                skins.push(other_name);
            }
        }
        const skins_sorted = py_sorted(skins);
        if (py_bool(base)) {
            if (!py_in(by_name, base)) {
                flags.push("camo base is not in squad_data: " + base);
                console.log("warning: " + name + " camo base is missing: " + base);
            } else {
                notes.push(
                    "camo skin of " + base
                    + ". quick battle rolls the base squad, then picks a skin"
                );
                const base_row = by_name[base];
                if (chance_value(item, "chance_1944") !== chance_value(base_row, "chance_1944")
                        || chance_value(item, "chance_1945") !== chance_value(base_row, "chance_1945")) {
                    flags.push("chance does not match the base squad, and this row is not rolled on its own");
                }
                const diff = member_difference(
                    members, split_members(dict_get(base_row, "members")), index,
                );
                const note = diff[0];
                const warning = diff[1];
                if (py_bool(note)) {
                    notes.push(note);
                }
                if (py_bool(warning)) {
                    flags.push(warning);
                    console.log("warning: " + name + " " + warning);
                }
            }
        }
        if (py_bool(skins_sorted)) {
            notes.push("skins: " + skins_sorted.join(", "));
        }

        const faction = dict_get(item, "faction") || "";
        for (let m = 0; m < members.length; m++) {
            const identity = members[m];
            let prefix = null;
            const candidates = ["german", "soviet", "civilian", "american"];
            for (let c = 0; c < candidates.length; c++) {
                const candidate = candidates[c];
                if (identity.startsWith(candidate + "_")) {
                    prefix = candidate;
                    break;
                }
            }
            if (prefix && py_bool(faction) && prefix !== faction) {
                const message = "member " + identity + " does not match faction " + faction;
                if (!py_in(flags, message)) {
                    flags.push(message);
                    console.log("warning: " + name + " " + message);
                }
            }
        }

        let cost: number;
        try {
            cost = py_int(dict_get(item, "cost") || 0);
        } catch (err) {
            if (err instanceof PyError && (err.kind === "TypeError" || err.kind === "ValueError")) {
                cost = 0;
                flags.push("cost is not a number");
            } else {
                throw err;
            }
        }

        const row = {
            'key': name,
            'name': name,
            'faction': faction,
            'type': dict_get(item, "type") || "",
            'category': category_for_type(dict_get(item, "type") || ""),
            'cost': cost,
            'members': members,
            'members_text': members.join(", "),
            'groups': groups,
            'soldiers': soldiers,
            'vehicles': vehicles,
            'missing': missing,
            'size': soldiers + vehicles + missing,
            'chance_1944': chance_value(item, "chance_1944"),
            'chance_1945': chance_value(item, "chance_1945"),
            'camo_base': base || "",
            'skins': skins_sorted,
            'scenarios': dict_get(scenario_use, name, []),
            'flags': flags,
            'notes': notes,
        };
        rows.push(row);
    }
    return rows;
}

export function chance_color(value: any): number[] {
    // fixed color scale so a 100 chance looks the same in every view
    if (value === null || value === undefined || value <= 0) {
        return [232, 230, 224];
    }
    const stops: any[] = [
        [0, [232, 230, 224]],
        [20, [214, 224, 234]],
        [50, [150, 178, 204]],
        [80, [78, 116, 156]],
        [100, [36, 72, 112]],
    ];
    if (value >= stops[stops.length - 1][0]) {
        return stops[stops.length - 1][1];
    }
    for (let index = 1; index < stops.length; index++) {
        const start_value = stops[index - 1][0];
        const start_color = stops[index - 1][1];
        const end_value = stops[index][0];
        const end_color = stops[index][1];
        if (value <= end_value) {
            const span = end_value - start_value;
            const blend = (value - start_value) / span;
            const channels = [];
            for (let channel = 0; channel < 3; channel++) {
                const start = start_color[channel];
                const end = end_color[channel];
                channels.push(py_int(start + (end - start) * blend));
            }
            return channels;
        }
    }
    return stops[stops.length - 1][1];
}

export function readable_ink(color: number[]): number[] {
    // dark text on pale cells, light text on a deep fill
    const luminance = (color[0] * 0.30) + (color[1] * 0.59) + (color[2] * 0.11);
    if (luminance < 150) {
        return [255, 248, 242];
    }
    return INK;
}

export function text_width(font: any, text: string): number {
    if (text === "") {
        return 0;
    }
    return font.get_rect(text).width;
}

export function fit_text(font: any, text: any, max_width: number): string {
    // truncate with an ellipsis so a label stays inside its cell
    if (text === null || text === undefined) {
        text = "";
    }
    if (text_width(font, text) <= max_width) {
        return text;
    }
    let trimmed = text;
    while (py_bool(trimmed) && text_width(font, trimmed + "...") > max_width) {
        trimmed = trimmed.slice(0, -1);
    }
    return trimmed + "...";
}

export function wrap_text(font: any, text: string, max_width: number): string[] {
    // word wrap. long single words are truncated
    const lines = [];
    let current = "";
    const words = text.split(" ");
    for (let i = 0; i < words.length; i++) {
        const word = words[i];
        const trial = current === "" ? word : current + " " + word;
        if (text_width(font, trial) <= max_width) {
            current = trial;
            continue;
        }
        if (current !== "") {
            lines.push(current);
        }
        if (text_width(font, word) <= max_width) {
            current = word;
        } else {
            lines.push(fit_text(font, word, max_width));
            current = "";
        }
    }
    if (current !== "") {
        lines.push(current);
    }
    return lines;
}

export class SquadReview {
    // pygame browser for squad_data

    rows: any[];
    by_name: any;
    filter_text: string;
    filter_faction: string;
    filter_category: string;
    filter_year: string;
    mode: string;
    compared: any[];
    focus_name: any;
    sort_column: string;
    sort_reverse: boolean;
    scroll: number;
    status: string;
    hot: any[];
    quit: boolean;
    screen: any;
    clock: any;
    font: any;
    font_small: any;
    font_title: any;
    font_value: any;
    studio: boolean;
    screen_w: number;
    screen_h: number;
    object_index: any;
    baseline: any;
    activity_log: string[];
    last_error: string;
    last_error_logged: string;
    studio_host: any;
    dirty: boolean;

    constructor(rows: any[], visible: boolean) {
        pygame.init();
        pygame.freetype.init();
        this.rows = rows;
        this.by_name = {};
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            this.by_name[row["key"]] = row;
        }
        this.studio = false;
        this.screen_w = SCREEN_W;
        this.screen_h = SCREEN_H;
        this.object_index = load_object_index(object_defs_directory());
        this.baseline = {};
        this.snapshot_baseline();
        this.activity_log = [];
        this.last_error = "";
        this.last_error_logged = "";
        this.studio_host = null;
        this.dirty = true;
        this.prepare_identities();

        this.filter_text = "";
        this.filter_faction = "all";
        this.filter_category = "all";
        this.filter_year = "any";
        this.mode = "roster";
        this.compared = [];
        this.focus_name = null;
        this.sort_column = "name";
        this.sort_reverse = false;
        this.scroll = 0;
        this.status = "";
        this.hot = [];
        this.quit = false;

        if (visible) {
            this.screen = pygame.display.set_mode([SCREEN_W, SCREEN_H]);
            pygame.display.set_caption("TWE squad data");
            pygame.key.set_repeat(400, 50);
            this.clock = pygame.time.Clock();
        } else {
            this.screen = pygame.Surface([SCREEN_W, SCREEN_H]);
            this.clock = null;
        }

        // None picks a real system font. get_default_font() warns on this machine
        this.font = pygame.freetype.SysFont(null, 14);
        this.font_small = pygame.freetype.SysFont(null, 12);
        this.font_title = pygame.freetype.SysFont(null, 20);
        this.font_value = pygame.freetype.SysFont(null, 16);
    }

    sort_value(row: any): any {
        const key = this.sort_column;
        if (py_in(["name", "faction", "type", "members_text", "category"], key)) {
            return py_str(dict_get(row, key, "")).toLowerCase();
        }
        if (py_in(["cost", "size", "soldiers", "vehicles", "chance_1944", "chance_1945"], key)) {
            return dict_get(row, key, 0);
        }
        return row["name"].toLowerCase();
    }

    ordered_rows(): any[] {
        const rows = this.rows.slice();
        py_sort_inplace(rows, (row: any) => [this.sort_value(row), row["name"].toLowerCase()], this.sort_reverse);
        return rows;
    }

    matches(row: any, query: string): boolean {
        const parts = [
            row["name"],
            row["faction"],
            row["type"],
            row["category"],
            row["members_text"],
            py_str(row["cost"]),
        ];
        for (let g = 0; g < row["groups"].length; g++) {
            const group = row["groups"][g];
            const info = group["info"];
            parts.push(group["identity"]);
            parts.push(info["display"]);
            parts.push(info["gear"]);
            parts.push(info["kind"]);
        }
        for (let u = 0; u < row["scenarios"].length; u++) {
            parts.push(row["scenarios"][u]["scenario"]);
        }
        for (let n = 0; n < row["notes"].length; n++) {
            parts.push(row["notes"][n]);
        }
        const haystack = parts.join(" ").toLowerCase();
        return py_in(haystack, query);
    }

    filtered_rows(): any[] {
        const query = this.filter_text.trim().toLowerCase();
        const result = [];
        const ordered = this.ordered_rows();
        for (let i = 0; i < ordered.length; i++) {
            const row = ordered[i];
            if (this.filter_faction !== "all" && row["faction"] !== this.filter_faction) {
                continue;
            }
            if (this.filter_category !== "all" && row["category"] !== this.filter_category) {
                continue;
            }
            if (this.filter_year === "1944" && row["chance_1944"] <= 0) {
                continue;
            }
            if (this.filter_year === "1945" && row["chance_1945"] <= 0) {
                continue;
            }
            if (py_bool(query) && this.matches(row, query) === false) {
                continue;
            }
            result.push(row);
        }
        return result;
    }

    rows_on_screen(): number {
        if (this.mode === "table") {
            return Math.max(1, py_floordiv(BODY_H - TABLE_HEADER_H, TABLE_ROW_H));
        }
        return Math.max(1, py_floordiv(BODY_H - LIST_HEADER_H, LIST_ROW_H));
    }

    clamp_scroll(): void {
        const window = this.rows_on_screen();
        const limit = Math.max(0, this.filtered_rows().length - window);
        if (this.scroll < 0) {
            this.scroll = 0;
        }
        if (this.scroll > limit) {
            this.scroll = limit;
        }
    }

    reveal_focus(): void {
        const filtered = this.filtered_rows();
        const names = [];
        for (let i = 0; i < filtered.length; i++) {
            names.push(filtered[i]["key"]);
        }
        if (!py_in(names, this.focus_name)) {
            return;
        }
        const index = names.indexOf(this.focus_name);
        const window = this.rows_on_screen();
        if (index < this.scroll) {
            this.scroll = index;
        } else if (index >= this.scroll + window) {
            this.scroll = index - window + 1;
        }
    }

    move_focus(delta: number): void {
        const rows = this.filtered_rows();
        if (!py_bool(rows)) {
            return;
        }
        const names = [];
        for (let i = 0; i < rows.length; i++) {
            names.push(rows[i]["key"]);
        }
        let index: number;
        if (py_in(names, this.focus_name)) {
            index = names.indexOf(this.focus_name) + delta;
            index = Math.max(0, Math.min(names.length - 1, index));
        } else if (delta < 0) {
            index = names.length - 1;
        } else {
            index = 0;
        }
        this.focus_name = names[index];
        this.reveal_focus();
    }

    show_only(name: string): void {
        this.compared = [name];
        this.focus_name = name;
        this.status = "";
    }

    show_toggle(name: string): void {
        this.focus_name = name;
        if (py_in(this.compared, name)) {
            py_list_remove(this.compared, name);
            this.status = "";
            return;
        }
        if (this.compared.length >= MAX_COMPARE) {
            this.status = "limit is " + String(MAX_COMPARE) + " squads. remove one first";
            return;
        }
        this.compared.push(name);
        this.status = "";
    }

    compare_visible(): void {
        const rows = this.filtered_rows();
        if (!py_bool(rows)) {
            this.status = "nothing matches the filter";
            return;
        }
        this.compared = [];
        const take = rows.slice(0, MAX_COMPARE);
        for (let i = 0; i < take.length; i++) {
            this.compared.push(take[i]["key"]);
        }
        this.focus_name = this.compared[0];
        if (rows.length > MAX_COMPARE) {
            this.status = (
                "comparing " + String(MAX_COMPARE) + " of " + String(rows.length)
                + " matching squads. narrow the filter to see the rest"
            );
        } else {
            this.status = "";
        }
    }

    color_for(name: string): any {
        if (!py_in(this.compared, name)) {
            return null;
        }
        return PLOT_COLORS[this.compared.indexOf(name) % PLOT_COLORS.length];
    }

    set_sort(key: string): void {
        if (this.sort_column === key) {
            this.sort_reverse = !this.sort_reverse;
        } else {
            this.sort_column = key;
            // text reads A to Z first. numbers read high to low first
            this.sort_reverse = !py_in(["name", "faction", "type", "members_text", "category"], key);
        }
        this.scroll = 0;
    }

    mark_header(rect: any, key: string): void {
        // tint the sorted column
        if (this.sort_column !== key) {
            return;
        }
        pygame.draw.rect(this.screen, [214, 226, 236], rect);
        pygame.draw.line(
            this.screen, ACCENT,
            [rect.left, rect.bottom - 1], [rect.right, rect.bottom - 1], 2,
        );
    }

    hit(pos: any): any[] {
        for (let i = this.hot.length - 1; i >= 0; i--) {
            const rect = this.hot[i][0];
            const action = this.hot[i][1];
            const payload = this.hot[i][2];
            if (point_in_rect(rect, pos)) {
                return [action, payload];
            }
        }
        return [null, null];
    }

    handle_click(pos: any, toggle: boolean): void {
        const found = this.hit(pos);
        const action = found[0];
        const payload = found[1];
        if (action === null) {
            return;
        }
        if (action === "faction") {
            this.filter_faction = payload;
            this.scroll = 0;
        } else if (action === "category") {
            this.filter_category = payload;
            this.scroll = 0;
        } else if (action === "year") {
            this.filter_year = payload;
            this.scroll = 0;
        } else if (action === "mode") {
            this.mode = payload;
            this.reveal_focus();
        } else if (action === "compare_visible") {
            this.compare_visible();
        } else if (action === "sort") {
            this.set_sort(payload);
        } else if (action === "row") {
            if (toggle) {
                this.show_toggle(payload);
            } else {
                this.show_only(payload);
            }
        } else if (action === "focus") {
            this.focus_name = payload;
        }
    }

    handle_event(event: any): void {
        this.dirty = true;
        if (event.type === pygame.QUIT) {
            this.quit = true;
            return;
        }
        if (event.type === pygame.TEXTINPUT) {
            if (this.studio) {
                return;
            }
            const mods = pygame.key.get_mods();
            if (mods & (pygame.KMOD_CTRL | pygame.KMOD_META)) {
                return;
            }
            this.filter_text += event.text;
            this.scroll = 0;
            return;
        }
        if (event.type === pygame.MOUSEWHEEL) {
            this.scroll -= event.y;
            this.clamp_scroll();
            return;
        }
        if (event.type === pygame.MOUSEBUTTONDOWN) {
            if (event.button === 1) {
                const mods = pygame.key.get_mods();
                const toggle = Boolean(mods & (pygame.KMOD_SHIFT | pygame.KMOD_CTRL | pygame.KMOD_META));
                this.handle_click(event.pos, toggle);
            } else if (event.button === 3) {
                this.handle_click(event.pos, true);
            }
            return;
        }
        if (event.type !== pygame.KEYDOWN) {
            return;
        }

        const mods = event.mod;
        if (event.key === pygame.K_q && (mods & (pygame.KMOD_CTRL | pygame.KMOD_META))) {
            this.quit = true;
        } else if (event.key === pygame.K_p && (mods & (pygame.KMOD_CTRL | pygame.KMOD_META))) {
            this.compare_visible();
        } else if (event.key === pygame.K_ESCAPE) {
            if (py_bool(this.filter_text)) {
                this.filter_text = "";
                this.scroll = 0;
            } else {
                this.compared = [];
                this.status = "";
            }
        } else if (event.key === pygame.K_BACKSPACE) {
            if (this.studio) {
                return;
            }
            this.filter_text = this.filter_text.slice(0, -1);
            this.scroll = 0;
        } else if (event.key === pygame.K_DOWN) {
            this.move_focus(1);
        } else if (event.key === pygame.K_UP) {
            this.move_focus(-1);
        } else if (event.key === pygame.K_PAGEUP) {
            this.move_focus(-this.rows_on_screen());
        } else if (event.key === pygame.K_PAGEDOWN) {
            this.move_focus(this.rows_on_screen());
        } else if (event.key === pygame.K_HOME) {
            this.scroll = 0;
            const rows = this.filtered_rows();
            if (py_bool(rows)) {
                this.focus_name = rows[0]["key"];
            }
        } else if (event.key === pygame.K_END) {
            const rows = this.filtered_rows();
            if (py_bool(rows)) {
                this.focus_name = rows[rows.length - 1]["key"];
                this.reveal_focus();
            }
        } else if (event.key === pygame.K_RETURN || event.key === pygame.K_KP_ENTER) {
            if (this.focus_name === null || this.focus_name === undefined) {
                return;
            }
            if (mods & pygame.KMOD_SHIFT) {
                this.show_toggle(this.focus_name);
            } else {
                this.show_only(this.focus_name);
            }
        }
    }

    blit(font: any, text: any, pos: any, color: any): number {
        if (text === null || text === undefined || text === "") {
            return 0;
        }
        const rendered_pair = font.render(text, color);
        const rendered = rendered_pair[0];
        this.screen.blit(rendered, pos);
        return rendered.get_width();
    }

    blit_in(font: any, text: any, rect: any, color: any, align: string): void {
        if (text === null || text === undefined) {
            text = "";
        }
        const rendered_pair = font.render(text, color);
        const rendered = rendered_pair[0];
        let x: number;
        if (align === "center") {
            x = rect.x + py_floordiv(rect.width - rendered.get_width(), 2);
        } else if (align === "right") {
            x = rect.right - rendered.get_width() - 6;
        } else {
            x = rect.x + 6;
        }
        const y = rect.y + py_floordiv(rect.height - rendered.get_height(), 2);
        this.screen.blit(rendered, [x, y]);
    }

    chip(label: string, x: number, y: number, active: boolean, action: any, payload: any): number {
        const width = text_width(this.font, label) + 18;
        const rect = pygame.Rect(x, y, width, 26);
        let fill: any;
        let color: any;
        let border: any;
        if (active) {
            fill = ACCENT;
            color = WHITE;
            border = ACCENT;
        } else {
            fill = WHITE;
            color = INK;
            border = LINE;
        }
        pygame.draw.rect(this.screen, fill, rect, 0, 5);
        pygame.draw.rect(this.screen, border, rect, 1, 5);
        this.blit_in(this.font, label, rect, color, "center");
        this.hot.push([rect, action, payload]);
        return width;
    }

    draw_bar(rect: any, fraction: number, color: any): void {
        pygame.draw.rect(this.screen, [232, 230, 224], rect, 0, 3);
        fraction = Math.max(0.0, Math.min(1.0, fraction));
        if (fraction > 0) {
            const fill_w = Math.max(2, py_int(rect.width * fraction));
            const fill = pygame.Rect(rect.x, rect.y, fill_w, rect.height);
            pygame.draw.rect(this.screen, color, fill, 0, 3);
        }
        pygame.draw.rect(this.screen, LINE, rect, 1, 3);
    }

    render_top(): void {
        this.blit(this.font_title, "squad data", [MARGIN, 12], INK);
        const shown = this.filtered_rows().length;
        let broken = 0;
        for (let i = 0; i < this.rows.length; i++) {
            broken += this.rows[i]["missing"];
        }
        let count = String(shown) + " of " + String(this.rows.length) + " shown";
        if (py_bool(this.compared)) {
            count += "    " + String(this.compared.length) + " compared";
        }
        if (py_bool(broken)) {
            count += "    " + String(broken) + " broken member references";
        }
        const count_color = py_bool(broken) ? WARN : MUTED;
        this.blit(this.font_small, count, [MARGIN, 42], count_color);

        const search = pygame.Rect(210, 14, 250, 26);
        pygame.draw.rect(this.screen, WHITE, search, 0, 5);
        pygame.draw.rect(this.screen, LINE, search, 1, 5);
        let shown_text: string;
        let color: any;
        if (py_bool(this.filter_text)) {
            shown_text = fit_text(this.font, this.filter_text, search.width - 16);
            color = INK;
        } else {
            shown_text = "name, type, weapon, member";
            color = MUTED;
        }
        this.blit(this.font, shown_text, [search.x + 8, search.y + 5], color);
        if (py_bool(this.filter_text)) {
            const caret_x = search.x + 8 + text_width(this.font, shown_text) + 1;
            pygame.draw.line(
                this.screen, ACCENT,
                [caret_x, search.y + 5], [caret_x, search.bottom - 5], 1,
            );
        }

        let x = search.right + 12;
        const faction_items: any[] = [["all", "all"], ["german", "german"], ["soviet", "soviet"], ["civilian", "civilian"]];
        for (let i = 0; i < faction_items.length; i++) {
            const value = faction_items[i][0];
            const label = faction_items[i][1];
            x += this.chip(label, x, 14, this.filter_faction === value, "faction", value) + 6;
        }

        const mode_labels: any[] = [["roster", "roster"], ["table", "table"]];
        const mode_widths = [];
        for (let i = 0; i < mode_labels.length; i++) {
            mode_widths.push(text_width(this.font, mode_labels[i][1]) + 18);
        }
        let mode_x = SCREEN_W - MARGIN - py_sum(mode_widths) - 6 * (mode_labels.length - 1);
        for (let index = 0; index < mode_labels.length; index++) {
            const value = mode_labels[index][0];
            const label = mode_labels[index][1];
            this.chip(label, mode_x, 14, this.mode === value, "mode", value);
            mode_x += mode_widths[index] + 6;
        }

        x = 210;
        const year_items: any[] = [["any", "any year"], ["1944", "1944"], ["1945", "1945"]];
        for (let i = 0; i < year_items.length; i++) {
            const value = year_items[i][0];
            const label = year_items[i][1];
            x += this.chip(label, x, 50, this.filter_year === value, "year", value) + 6;
        }
        for (let i = 0; i < CATEGORY_ORDER.length; i++) {
            const value = CATEGORY_ORDER[i];
            x += this.chip(value, x, 50, this.filter_category === value, "category", value) + 6;
        }
    }

    faction_mark(row: any, x: number, y: number, height: number): void {
        const color = dict_get(FACTION_COLOR, row["faction"], MUTED);
        pygame.draw.rect(this.screen, color, pygame.Rect(x, y + 4, 6, height - 8));
    }

    list_header_rects(panel: any): any[] {
        const y = panel.y;
        const height = LIST_HEADER_H;
        const specs: any[] = [
            ["name", "name", 8, 322],
            ["type", "type", 330, 158],
            ["cost", "cost", 488, 48],
            ["chance_1944", "1944", 536, 48],
            ["chance_1945", "1945", 584, 52],
        ];
        const headers = [];
        for (let i = 0; i < specs.length; i++) {
            const key = specs[i][0];
            const label = specs[i][1];
            const spec_x = specs[i][2];
            const width = specs[i][3];
            const rect = pygame.Rect(panel.x + spec_x, y, width, height);
            headers.push([key, label, rect]);
        }
        return headers;
    }

    render_list(): void {
        const panel = pygame.Rect(MARGIN, BODY_Y, LIST_W, BODY_H);
        pygame.draw.rect(this.screen, PANEL, panel);
        pygame.draw.rect(this.screen, LINE, panel, 1);

        const headers = this.list_header_rects(panel);
        for (let i = 0; i < headers.length; i++) {
            const key = headers[i][0];
            const label = headers[i][1];
            const rect = headers[i][2];
            this.mark_header(rect, key);
            let align = "left";
            if (key === "cost" || key === "chance_1944" || key === "chance_1945") {
                align = "right";
            }
            this.blit_in(this.font_small, label, rect, MUTED, align);
            this.hot.push([rect, "sort", key]);
        }
        pygame.draw.line(
            this.screen, LINE,
            [panel.x, panel.y + LIST_HEADER_H],
            [panel.right, panel.y + LIST_HEADER_H],
            1,
        );

        const rows = this.filtered_rows();
        const body = pygame.Rect(panel.x, panel.y + LIST_HEADER_H, panel.width, panel.height - LIST_HEADER_H);
        this.screen.set_clip(body);
        let y = body.y;
        const visible = rows.slice(this.scroll);
        for (let i = 0; i < visible.length; i++) {
            const row = visible[i];
            if (y + LIST_ROW_H > body.bottom) {
                break;
            }
            const row_rect = pygame.Rect(panel.x + 1, y, panel.width - 2, LIST_ROW_H);
            if (row["key"] === this.focus_name) {
                pygame.draw.rect(this.screen, FOCUS, row_rect);
            }
            const color = this.color_for(row["key"]);
            this.faction_mark(row, panel.x + 4, y, LIST_ROW_H);
            if (color !== null) {
                pygame.draw.rect(
                    this.screen, color,
                    pygame.Rect(panel.x + 12, y + 4, 6, LIST_ROW_H - 8),
                );
            }
            let name_color = INK;
            if (py_bool(row["flags"])) {
                name_color = WARN;
            } else if (color !== null) {
                name_color = color;
            }
            const name = fit_text(this.font, row["name"], 304);
            this.blit(this.font, name, [panel.x + 22, y + 4], name_color);
            this.blit_in(
                this.font_small,
                fit_text(this.font_small, row["type"], 146),
                pygame.Rect(panel.x + 330, y, 158, LIST_ROW_H),
                MUTED, "left",
            );
            this.blit_in(
                this.font, String(row["cost"]),
                pygame.Rect(panel.x + 488, y, 42, LIST_ROW_H),
                INK, "right",
            );
            this.blit_in(
                this.font_small, String(row["chance_1944"]),
                pygame.Rect(panel.x + 536, y, 42, LIST_ROW_H),
                INK, "right",
            );
            this.blit_in(
                this.font_small, String(row["chance_1945"]),
                pygame.Rect(panel.x + 584, y, 46, LIST_ROW_H),
                INK, "right",
            );
            this.hot.push([row_rect, "row", row["key"]]);
            y += LIST_ROW_H;
        }
        this.screen.set_clip(null);

        if (!py_bool(rows)) {
            this.blit(this.font, "no squads match", [panel.x + 14, body.y + 12], MUTED);
        }
    }

    table_columns(panel: any): any[] {
        const columns: any[] = [
            ["name", "name", 280],
            ["faction", "faction", 78],
            ["type", "type", 150],
            ["cost", "cost", 54],
            ["soldiers", "men", 46],
            ["vehicles", "veh", 46],
            ["chance_1944", "1944", 52],
            ["chance_1945", "1945", 52],
        ];
        let used = 0;
        for (let i = 0; i < columns.length; i++) {
            used += columns[i][2];
        }
        columns.push(["members_text", "members", panel.width - used]);
        const laid = [];
        let x = panel.x;
        for (let i = 0; i < columns.length; i++) {
            const key = columns[i][0];
            const label = columns[i][1];
            const width = columns[i][2];
            laid.push([key, label, pygame.Rect(x, panel.y, width, TABLE_HEADER_H)]);
            x += width;
        }
        return laid;
    }

    render_table(): void {
        const panel = pygame.Rect(MARGIN, BODY_Y, SCREEN_W - MARGIN * 2, BODY_H);
        pygame.draw.rect(this.screen, PANEL, panel);
        pygame.draw.rect(this.screen, LINE, panel, 1);
        const columns = this.table_columns(panel);

        for (let i = 0; i < columns.length; i++) {
            const key = columns[i][0];
            const label = columns[i][1];
            const rect = columns[i][2];
            this.hot.push([rect, "sort", key]);
            this.mark_header(rect, key);
            let align: string;
            if (key === "name" || key === "faction" || key === "type" || key === "members_text") {
                align = "left";
            } else {
                align = "center";
            }
            this.blit_in(this.font_small, label, rect, MUTED, align);
        }
        pygame.draw.line(
            this.screen, LINE,
            [panel.x, panel.y + TABLE_HEADER_H],
            [panel.right, panel.y + TABLE_HEADER_H],
            1,
        );

        const rows = this.filtered_rows();
        const body = pygame.Rect(panel.x, panel.y + TABLE_HEADER_H, panel.width, panel.height - TABLE_HEADER_H);
        this.screen.set_clip(body);
        let y = body.y;
        const visible = rows.slice(this.scroll);
        for (let i = 0; i < visible.length; i++) {
            const row = visible[i];
            if (y + TABLE_ROW_H > body.bottom) {
                break;
            }
            const row_rect = pygame.Rect(panel.x + 1, y, panel.width - 2, TABLE_ROW_H);
            if (row["key"] === this.focus_name) {
                pygame.draw.rect(this.screen, FOCUS, row_rect);
            }
            const color = this.color_for(row["key"]);
            if (color !== null) {
                pygame.draw.rect(this.screen, color, pygame.Rect(panel.x + 1, y + 3, 8, TABLE_ROW_H - 6));
            }
            for (let c = 0; c < columns.length; c++) {
                const key = columns[c][0];
                const header = columns[c][2];
                const cell = pygame.Rect(header.x, y, header.width, TABLE_ROW_H);
                if (key === "name") {
                    this.faction_mark(row, cell.x + 4, y, TABLE_ROW_H);
                    const label = fit_text(this.font_small, row["name"], cell.width - 24);
                    let ink = py_bool(row["flags"]) ? WARN : INK;
                    if (color !== null && py_eq(row["flags"], [])) {
                        ink = color;
                    }
                    const name_cell = pygame.Rect(cell.x + 8, cell.y, cell.width - 8, cell.height);
                    this.blit_in(this.font_small, label, name_cell, ink, "left");
                } else if (key === "faction") {
                    this.blit_in(this.font_small, row["faction"], cell, MUTED, "left");
                } else if (key === "type") {
                    const label = fit_text(this.font_small, row["type"], cell.width - 12);
                    this.blit_in(this.font_small, label, cell, INK, "left");
                } else if (key === "members_text") {
                    const label = fit_text(this.font_small, row["members_text"], cell.width - 12);
                    const ink = py_bool(row["missing"]) ? WARN : MUTED;
                    this.blit_in(this.font_small, label, cell, ink, "left");
                } else if (key === "chance_1944" || key === "chance_1945") {
                    const value = row[key];
                    const fill = chance_color(value);
                    const inset = pygame.Rect(cell.x + 2, cell.y + 2, cell.width - 4, cell.height - 4);
                    pygame.draw.rect(this.screen, fill, inset);
                    this.blit_in(this.font_small, String(value), cell, readable_ink(fill), "center");
                } else {
                    this.blit_in(this.font_small, String(row[key]), cell, INK, "center");
                }
            }
            this.hot.push([row_rect, "row", row["key"]]);
            y += TABLE_ROW_H;
        }
        this.screen.set_clip(null);
        if (!py_bool(rows)) {
            this.blit(this.font, "no squads match", [panel.x + 14, body.y + 12], MUTED);
        }
    }

    render_chance_block(rect: any, row: any, swatch: any): void {
        // one squad's 1944 and 1945 chances as two bars
        const label_w = 36;
        const value_w = 28;
        const gap = 8;
        let bar_w = py_floordiv(rect.width - label_w * 2 - value_w * 2 - gap, 2);
        if (bar_w < 20) {
            bar_w = 20;
        }
        const y = rect.y + py_floordiv(rect.height - 14, 2);
        let x = rect.x;
        if (swatch !== null && swatch !== undefined) {
            pygame.draw.rect(this.screen, swatch, pygame.Rect(rect.x, rect.y + 4, 8, rect.height - 8));
            x = rect.x + 14;
        }
        this.blit(this.font_small, "1944", [x, y], MUTED);
        const bar = pygame.Rect(x + label_w, y, bar_w, 14);
        this.draw_bar(bar, row["chance_1944"] / 100.0, BAR_1944);
        this.blit(this.font_small, String(row["chance_1944"]), [bar.right + 4, y], INK);
        const x2 = bar.right + value_w + gap;
        this.blit(this.font_small, "1945", [x2, y], MUTED);
        const bar2 = pygame.Rect(x2 + label_w, y, bar_w, 14);
        this.draw_bar(bar2, row["chance_1945"] / 100.0, BAR_1945);
        this.blit(this.font_small, String(row["chance_1945"]), [bar2.right + 4, y], INK);
    }

    render_chances(panel: any): void {
        this.blit(this.font, "year chance", [panel.x + 12, panel.y + 8], INK);
        this.blit(
            this.font_small,
            "0 to 100. quick battle rolls this before it will buy the squad.",
            [panel.x + 110, panel.y + 10],
            MUTED,
        );
        if (!py_bool(this.compared)) {
            const hint = "Click a squad to see its chances and roster. Shift-click to compare.";
            this.blit(this.font, hint, [panel.x + 12, panel.y + 46], MUTED);
            return;
        }

        if (this.compared.length === 1) {
            const row = dict_get(this.by_name, this.compared[0]);
            if (row === null) {
                return;
            }
            const color = this.color_for(row["key"]);
            this.blit(this.font_value, row["name"], [panel.x + 12, panel.y + 36], color);
            const block = pygame.Rect(panel.x + 12, panel.y + 68, panel.width - 24, 28);
            this.render_chance_block(block, row, null);
            return;
        }

        let y = panel.y + 32;
        for (let i = 0; i < this.compared.length; i++) {
            const name = this.compared[i];
            const row = dict_get(this.by_name, name);
            if (row === null) {
                continue;
            }
            if (y + 48 > panel.bottom) {
                break;
            }
            const color = this.color_for(name);
            const line = pygame.Rect(panel.x + 8, y, panel.width - 16, 46);
            if (name === this.focus_name) {
                pygame.draw.rect(this.screen, FOCUS, line, 0, 3);
            }
            pygame.draw.rect(this.screen, color, pygame.Rect(panel.x + 14, y + 6, 8, 10));
            const label = fit_text(this.font, row["name"], panel.width - 40);
            this.blit(this.font, label, [panel.x + 28, y + 3], color);
            const block = pygame.Rect(panel.x + 12, y + 22, panel.width - 24, 18);
            this.render_chance_block(block, row, null);
            this.hot.push([line, "focus", name]);
            y += 48;
        }
    }

    render_roster(panel: any): void {
        pygame.draw.line(
            this.screen, LINE,
            [panel.x, panel.y], [panel.right, panel.y], 1,
        );
        let row = null;
        if (this.focus_name !== null && this.focus_name !== undefined) {
            row = dict_get(this.by_name, this.focus_name);
        }
        let title = "roster";
        if (row !== null) {
            const bits = [];
            if (py_bool(row["soldiers"])) {
                bits.push(String(row["soldiers"]) + " soldiers");
            }
            if (py_bool(row["vehicles"])) {
                bits.push(String(row["vehicles"]) + " vehicles");
            }
            if (py_bool(row["missing"])) {
                bits.push(String(row["missing"]) + " missing");
            }
            if (py_bool(bits)) {
                title += "    " + bits.join(", ");
            }
        }
        const title_color = row !== null && py_bool(row["missing"]) ? WARN : INK;
        this.blit(this.font, title, [panel.x + 12, panel.y + 8], title_color);
        if (row === null) {
            this.blit(this.font, "Select a squad.", [panel.x + 12, panel.y + 36], MUTED);
            return;
        }

        const header_y = panel.y + 32;
        this.blit(this.font_small, "n", [panel.x + 12, header_y], MUTED);
        this.blit(this.font_small, "resolved", [panel.x + 44, header_y], MUTED);
        this.blit(this.font_small, "identity", [panel.x + 280, header_y], MUTED);
        this.blit(this.font_small, "kind", [panel.x + 530, header_y], MUTED);
        this.blit(this.font_small, "carried", [panel.x + 610, header_y], MUTED);

        let y = header_y + 18;
        for (let g = 0; g < row["groups"].length; g++) {
            const group = row["groups"][g];
            if (y + 22 > panel.bottom) {
                this.blit(this.font_small, "more members below the fold", [panel.x + 12, y], MUTED);
                break;
            }
            const info = group["info"];
            let ink: any;
            if (info["kind"] === "missing") {
                ink = WARN;
            } else if (info["kind"] === "vehicle") {
                ink = VEHICLE_COLOR;
            } else if (info["kind"] === "soldier") {
                ink = SOLDIER_COLOR;
            } else {
                ink = INK;
            }
            this.blit(this.font, String(group["count"]), [panel.x + 12, y + 2], INK);
            const display = fit_text(this.font, info["display"], 220);
            this.blit(this.font, display, [panel.x + 44, y + 2], ink);
            const identity = fit_text(this.font_small, group["identity"], 240);
            this.blit(this.font_small, identity, [panel.x + 280, y + 4], MUTED);
            this.blit(this.font_small, info["kind"], [panel.x + 530, y + 4], ink);
            if (py_bool(info["gear"])) {
                const gear = fit_text(this.font_small, info["gear"], panel.right - (panel.x + 610) - 12);
                this.blit(this.font_small, gear, [panel.x + 610, y + 4], INK);
            }
            y += 22;
        }
    }

    render_side(): void {
        const panel = pygame.Rect(
            MARGIN + LIST_W + 10, BODY_Y,
            SCREEN_W - LIST_W - MARGIN * 2 - 10, BODY_H,
        );
        pygame.draw.rect(this.screen, PANEL, panel);
        pygame.draw.rect(this.screen, LINE, panel, 1);
        let chart_h: number;
        if (this.compared.length > 1) {
            chart_h = 36 + 48 * this.compared.length;
        } else {
            chart_h = 112;
        }
        chart_h = Math.min(chart_h, py_floordiv(panel.height, 2));
        this.render_chances(pygame.Rect(panel.x, panel.y, panel.width, chart_h));
        this.render_roster(pygame.Rect(panel.x, panel.y + chart_h, panel.width, panel.height - chart_h));
    }

    render_detail(): void {
        const rect = pygame.Rect(MARGIN, DETAIL_Y, SCREEN_W - MARGIN * 2, DETAIL_H);
        pygame.draw.rect(this.screen, PANEL, rect);
        pygame.draw.rect(this.screen, LINE, rect, 1);
        let row = null;
        if (this.focus_name !== null && this.focus_name !== undefined) {
            row = dict_get(this.by_name, this.focus_name);
        }
        if (row === null) {
            this.blit(this.font, "Select a squad.", [rect.x + 12, rect.y + 12], MUTED);
            return;
        }

        const color = this.color_for(row["key"]);
        let name_color = color !== null ? color : INK;
        if (py_bool(row["flags"])) {
            name_color = WARN;
        }
        this.faction_mark(row, rect.x + 8, rect.y + 8, 22);
        this.blit(this.font_title, row["name"], [rect.x + 20, rect.y + 8], name_color);

        const stats = [
            row["faction"],
            row["type"],
            "budget " + row["category"],
            "cost " + String(row["cost"]),
            String(row["size"]) + " members",
            String(row["chance_1944"]) + " in 1944",
            String(row["chance_1945"]) + " in 1945",
        ].join("   ");
        this.blit(
            this.font_small,
            fit_text(this.font_small, stats, rect.width - 36),
            [rect.x + 20, rect.y + 34],
            INK,
        );

        const mix = pygame.Rect(rect.x + 20, rect.y + 52, 280, 12);
        const total = row["size"];
        if (total > 0) {
            pygame.draw.rect(this.screen, [232, 230, 224], mix, 0, 3);
            let cursor = mix.x;
            const segments: any[] = [
                [row["soldiers"], SOLDIER_COLOR],
                [row["vehicles"], VEHICLE_COLOR],
                [row["missing"], WARN],
            ];
            for (let i = 0; i < segments.length; i++) {
                const count = segments[i][0];
                const fill = segments[i][1];
                if (count <= 0) {
                    continue;
                }
                let width = py_int(mix.width * (count / Number(total)));
                if (width < 2) {
                    width = 2;
                }
                pygame.draw.rect(
                    this.screen, fill,
                    pygame.Rect(cursor, mix.y, width, mix.height),
                );
                cursor += width;
            }
            pygame.draw.rect(this.screen, LINE, mix, 1, 3);
        }
        let mix_label = String(row["soldiers"]) + " soldiers    " + String(row["vehicles"]) + " vehicles";
        if (py_bool(row["missing"])) {
            mix_label += "    " + String(row["missing"]) + " missing";
        }
        this.blit(this.font_small, mix_label, [mix.right + 10, mix.y - 1], MUTED);

        let y = rect.y + 76;
        const note_text = row["notes"].join("  ");
        if (py_bool(note_text)) {
            const wrapped = wrap_text(this.font_small, note_text, rect.width - 36).slice(0, 2);
            for (let i = 0; i < wrapped.length; i++) {
                this.blit(this.font_small, wrapped[i], [rect.x + 20, y], MUTED);
                y += 14;
            }
        }
        let scenario_text: string;
        if (py_bool(row["scenarios"])) {
            const bits = [];
            for (let i = 0; i < row["scenarios"].length; i++) {
                const use = row["scenarios"][i];
                let year = "";
                if (py_bool(use["year"])) {
                    year = " " + py_str(use["year"]);
                }
                bits.push(use["scenario"] + year + " x" + String(use["count"]));
            }
            scenario_text = "scenarios: " + bits.join(", ");
        } else {
            scenario_text = "scenarios: none. it can still be rolled into a quick battle";
        }
        const scenario_lines = wrap_text(this.font_small, scenario_text, rect.width - 36).slice(0, 2);
        for (let i = 0; i < scenario_lines.length; i++) {
            this.blit(this.font_small, scenario_lines[i], [rect.x + 20, y], INK);
            y += 14;
        }
        if (py_bool(row["flags"])) {
            this.blit(
                this.font_small,
                fit_text(this.font_small, row["flags"].join("   "), rect.width - 36),
                [rect.x + 20, y],
                WARN,
            );
            y += 14;
        }
        const members = "members: " + row["members_text"];
        const member_lines = wrap_text(this.font_small, members, rect.width - 36).slice(0, 2);
        for (let i = 0; i < member_lines.length; i++) {
            this.blit(this.font_small, member_lines[i], [rect.x + 20, y], MUTED);
            y += 14;
        }
    }

    render_help(): void {
        if (py_bool(this.status)) {
            this.blit(this.font_small, this.status, [MARGIN, SCREEN_H - 18], WARN);
            return;
        }
        const help_text = (
            "click: show one    shift-click or right-click: compare    "
            + "ctrl-p: compare shown    arrows: move    enter: show    "
            + "esc: clear filter, then clear comparison    ctrl-q: quit    "
            + "color mark: faction    second mark: in the comparison"
        );
        this.blit(this.font_small, help_text, [MARGIN, SCREEN_H - 18], MUTED);
    }

    render(): void {
        this.hot = [];
        this.clamp_scroll();
        if (this.studio) {
            this.render_studio();
        } else {
            this.screen.fill(BG);
            this.render_top();
            if (this.mode === "table") {
                this.render_table();
            } else {
                this.render_list();
                this.render_side();
            }
            this.render_detail();
            this.render_help();
        }
        if (this.clock !== null) {
            pygame.display.flip();
        }
        if (this.studio_host && typeof this.studio_host.refresh === "function") {
            this.studio_host.refresh();
        }
        this.dirty = false;
    }

    prepare_identities(): void {
        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i];
            row["loaded_name"] = row["name"];
            if (typeof row["members"] !== "string") {
                row["members_disk"] = Array.isArray(row["members"]) ? row["members"].join(",") : String(row["members_text"] || "");
            } else {
                row["members_disk"] = row["members"];
            }
        }
        try {
            const source = fs.readFileSync(database_path(), "utf8");
            attach_source_lines(this.rows, source, "squad_data");
            for (let i = 0; i < this.rows.length; i++) {
                const row = this.rows[i];
                if (row["source_line"]) {
                    const parsed = JSON.parse(row["source_line"].trim().replace(/,$/, ""));
                    if (typeof parsed.members === "string") {
                        row["members_disk"] = parsed.members;
                    }
                }
            }
        } catch (_err) {
            // source lines are optional for Node --check
        }
        this.snapshot_baseline();
    }

    mark_dirty(): void {
        this.dirty = true;
    }

    snapshot_baseline(): void {
        this.baseline = {};
        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i];
            this.baseline[row["loaded_name"] || row["key"]] = clone_row(row, SQUAD_FIELDS);
        }
    }

    log_activity(message: string, _kind?: string): void {
        this.activity_log.push(message);
        if (this.activity_log.length > 40) {
            this.activity_log = this.activity_log.slice(-40);
        }
        this.status = message;
    }

    report_error(err: any): void {
        const message = String(err && err.message ? err.message : err);
        const text = err && err.stack ? String(err.stack) : message;
        this.last_error = message;
        if (message !== this.last_error_logged) {
            this.last_error_logged = message;
            this.log_activity("error: " + message, "warn");
            console.log(text);
        }
        this.dirty = true;
    }

    clear_tool_error(): void {
        this.last_error = "";
        this.last_error_logged = "";
        this.dirty = true;
    }

    pending_changes(): any[] {
        const current: any = {};
        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i];
            current[row["loaded_name"] || row["key"]] = clone_row(row, SQUAD_FIELDS);
        }
        return collect_row_changes("squad_data", this.baseline, current, SQUAD_FIELDS, (row) => row["name"]);
    }

    row_by_loaded(loaded_name: string): any {
        for (let i = 0; i < this.rows.length; i++) {
            if ((this.rows[i]["loaded_name"] || this.rows[i]["name"]) === loaded_name) {
                return this.rows[i];
            }
        }
        return this.by_name[loaded_name] || null;
    }

    current_key_for_baseline(loaded_name: string): string {
        const row = this.row_by_loaded(loaded_name);
        return row ? row["name"] : loaded_name;
    }

    rebuild_by_name(): void {
        this.by_name = {};
        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i];
            row["key"] = row["name"];
            this.by_name[row["name"]] = row;
        }
    }

    remap_name(from_name: string, to_name: string): void {
        if (this.focus_name === from_name) {
            this.focus_name = to_name;
        }
        for (let i = 0; i < this.compared.length; i++) {
            if (this.compared[i] === from_name) {
                this.compared[i] = to_name;
            }
        }
    }

    refresh_row(row: any): void {
        const members = split_members(row["members_disk"] !== undefined ? row["members_disk"] : row["members"]);
        const groups = member_groups(members, this.object_index);
        let soldiers = 0;
        let vehicles = 0;
        let missing = 0;
        for (let g = 0; g < groups.length; g++) {
            const kind = groups[g]["info"]["kind"];
            if (kind === "soldier") {
                soldiers += groups[g]["count"];
            } else if (kind === "vehicle") {
                vehicles += groups[g]["count"];
            } else if (kind === "missing") {
                missing += groups[g]["count"];
            }
        }
        row["members"] = members;
        row["members_text"] = members.join(", ");
        row["groups"] = groups;
        row["soldiers"] = soldiers;
        row["vehicles"] = vehicles;
        row["missing"] = missing;
        row["size"] = soldiers + vehicles + missing;
        row["category"] = category_for_type(row["type"] || "");
        row["key"] = row["name"];
    }

    parse_number(value: any): number | null {
        if (value === null || value === undefined) {
            return null;
        }
        const text = String(value).trim();
        if (text === "") {
            return null;
        }
        const number = Number(text);
        if (!Number.isFinite(number)) {
            return null;
        }
        return number;
    }

    set_field(name: string, field: string, value: any, silent: boolean = false): boolean {
        const row = this.by_name[name] || this.row_by_loaded(name);
        if (!row) {
            return false;
        }
        if (SQUAD_FIELDS.indexOf(field) === -1) {
            return false;
        }
        if (field === "name") {
            const next = String(value == null ? "" : value).trim();
            if (next === "") {
                this.last_error = "name cannot be empty";
                this.log_activity(this.last_error, "warn");
                return false;
            }
            if (next !== row["name"] && this.by_name[next]) {
                this.last_error = "a squad named " + next + " already exists";
                this.log_activity(this.last_error, "warn");
                return false;
            }
            const previous = row["name"];
            row["name"] = next;
            this.rebuild_by_name();
            this.remap_name(previous, next);
        } else if (field === "cost" || field === "chance_1944" || field === "chance_1945") {
            const number = this.parse_number(value);
            if (number === null) {
                this.last_error = field + " must be a number";
                this.log_activity(this.last_error, "warn");
                return false;
            }
            if ((field === "chance_1944" || field === "chance_1945") && (number < 0 || number > 100)) {
                const baseline = this.baseline[row["loaded_name"]];
                if (!baseline || baseline[field] !== number) {
                    this.last_error = field + " must stay between 0 and 100";
                    this.log_activity(this.last_error, "warn");
                    return false;
                }
            }
            row[field] = number;
        } else if (field === "members") {
            row["members_disk"] = String(value);
            row["members"] = split_members(value);
            row["members_text"] = row["members"].join(", ");
        } else {
            row[field] = value;
        }
        this.refresh_row(row);
        this.dirty = true;
        if (!silent) {
            this.log_activity("edited " + row["name"] + " " + field);
        }
        return true;
    }

    undo_change(change_id: string): void {
        const changes = this.pending_changes();
        for (let i = 0; i < changes.length; i++) {
            if (changes[i].id !== change_id) {
                continue;
            }
            const row = this.row_by_loaded(changes[i].row_name);
            if (!row) {
                return;
            }
            this.set_field(row["name"], changes[i].field, changes[i].original, true);
            this.log_activity("undid " + changes[i].summary);
            return;
        }
    }

    undo_all(): void {
        const kept_focus = this.focus_name && this.by_name[this.focus_name]
            ? (this.by_name[this.focus_name]["loaded_name"] || this.focus_name)
            : this.focus_name;
        const kept_compared = [];
        for (let i = 0; i < this.compared.length; i++) {
            const row = this.by_name[this.compared[i]];
            kept_compared.push(row ? (row["loaded_name"] || row["name"]) : this.compared[i]);
        }
        const keys = Object.keys(this.baseline);
        for (let i = 0; i < keys.length; i++) {
            const loaded = keys[i];
            const row = this.row_by_loaded(loaded);
            const was = this.baseline[loaded];
            if (!row || !was) {
                continue;
            }
            for (let f = 0; f < SQUAD_FIELDS.length; f++) {
                const field = SQUAD_FIELDS[f];
                if (field === "members") {
                    row["members_disk"] = was["members"];
                } else {
                    row[field] = was[field];
                }
            }
            this.refresh_row(row);
        }
        this.rebuild_by_name();
        this.focus_name = kept_focus && this.by_name[kept_focus] ? kept_focus : this.focus_name;
        this.compared = [];
        for (let i = 0; i < kept_compared.length; i++) {
            if (this.by_name[kept_compared[i]]) {
                this.compared.push(kept_compared[i]);
            }
        }
        this.dirty = true;
        this.log_activity("undid all squad edits");
    }

    commit_saved(): void {
        try {
            const source = fs.readFileSync(database_path(), "utf8");
            attach_source_lines(this.rows, source, "squad_data");
        } catch (_err) {
            // keep the previous source lines if the file cannot be re-read
        }
        for (let i = 0; i < this.rows.length; i++) {
            this.rows[i]["loaded_name"] = this.rows[i]["name"];
        }
        this.snapshot_baseline();
    }

    current_snippet(): string {
        const rows = [];
        if (this.focus_name && this.by_name[this.focus_name]) {
            rows.push(this.by_name[this.focus_name]);
        } else {
            for (let i = 0; i < this.rows.length; i++) {
                rows.push(this.rows[i]);
            }
        }
        return snippet_for_rows(rows, SQUAD_FIELDS);
    }

    row_updates(): { original_name: string; fields: any; baseline: any }[] {
        const updates = [];
        const keys = Object.keys(this.baseline);
        for (let i = 0; i < keys.length; i++) {
            const loaded = keys[i];
            const row = this.row_by_loaded(loaded);
            if (!row) {
                continue;
            }
            const now = clone_row(row, SQUAD_FIELDS);
            const fields: any = {};
            let changed = false;
            for (let f = 0; f < SQUAD_FIELDS.length; f++) {
                const field = SQUAD_FIELDS[f];
                if (JSON.stringify(now[field]) !== JSON.stringify(this.baseline[loaded][field])) {
                    fields[field] = now[field];
                    changed = true;
                }
            }
            if (changed) {
                updates.push({ original_name: loaded, fields: fields, baseline: this.baseline[loaded] });
            }
        }
        return updates;
    }

    resize_screen(width: number, height: number): void {
        this.dirty = true;
        this.screen_w = Math.max(320, width | 0);
        this.screen_h = Math.max(240, height | 0);
        if (this.clock !== null) {
            this.screen = pygame.display.set_mode([this.screen_w, this.screen_h]);
        } else {
            this.screen = pygame.Surface([this.screen_w, this.screen_h]);
        }
    }

    render_studio(): void {
        const w = this.screen.get_width();
        const h = this.screen.get_height();
        this.screen.fill([24, 28, 32]);
        const row = this.focus_name ? this.by_name[this.focus_name] : null;
        if (this.focus_name && row == null) {
            this.focus_name = null;
        }
        this.blit(this.font_title, row ? row["name"] : "squad data", [16, 14], [232, 236, 240]);
        if (this.last_error) {
            this.blit(this.font_small, "error on screen — see the log", [16, 40], [232, 84, 84]);
        }
        if (this.mode === "table") {
            this.render_studio_table(w, h);
            return;
        }
        if (row === null) {
            this.blit(this.font, "Select a squad in the side panel.", [16, 56], [148, 160, 172]);
            return;
        }
        const stats = [
            row["faction"],
            row["type"],
            "cost " + String(row["cost"]),
            String(row["size"]) + " members",
            String(row["chance_1944"]) + " in 1944",
            String(row["chance_1945"]) + " in 1945",
        ].join("    ");
        this.blit(this.font, stats, [16, 44], [180, 190, 200]);
        this.draw_bar(pygame.Rect(16, 72, Math.max(80, w - 220), 14), row["chance_1944"] / 100, [86, 140, 196]);
        this.blit(this.font_small, "1944", [w - 190, 70], [148, 160, 172]);
        this.draw_bar(pygame.Rect(16, 94, Math.max(80, w - 220), 14), row["chance_1945"] / 100, [196, 140, 86]);
        this.blit(this.font_small, "1945", [w - 190, 92], [148, 160, 172]);

        if (this.compared.length > 1) {
            let y = 124;
            for (let i = 0; i < this.compared.length; i++) {
                const other = this.by_name[this.compared[i]];
                if (!other) {
                    continue;
                }
                const color = this.color_for(other["key"]) || [180, 190, 200];
                this.blit(this.font_small, other["name"] + "  " + other["chance_1944"] + " / " + other["chance_1945"], [16, y], color);
                y += 18;
            }
        }

        let y = this.compared.length > 1 ? 124 + this.compared.length * 18 + 12 : 128;
        this.blit(this.font, "roster", [16, y], [232, 236, 240]);
        y += 24;
        for (let g = 0; g < row["groups"].length; g++) {
            if (y + 20 > h - 16) {
                this.blit(this.font_small, "more members below the fold", [16, y], [148, 160, 172]);
                break;
            }
            const group = row["groups"][g];
            const info = group["info"];
            const line = String(group["count"]) + "  " + info["display"] + "  ·  " + group["identity"]
                + (info["gear"] ? "  ·  " + info["gear"] : "");
            this.blit(this.font, fit_text(this.font, line, w - 32), [16, y], [220, 224, 228]);
            y += 20;
        }
        if (row["notes"] && row["notes"].length) {
            this.blit(this.font_small, fit_text(this.font_small, row["notes"].join("  "), w - 32), [16, h - 28], [148, 160, 172]);
        }
    }

    render_studio_table(w: number, h: number): void {
        const rows = this.filtered_rows();
        let y = 48;
        this.blit(this.font_small, "name", [16, y], [148, 160, 172]);
        this.blit(this.font_small, "faction", [280, y], [148, 160, 172]);
        this.blit(this.font_small, "type", [370, y], [148, 160, 172]);
        this.blit(this.font_small, "cost", [520, y], [148, 160, 172]);
        this.blit(this.font_small, "1944", [570, y], [148, 160, 172]);
        this.blit(this.font_small, "1945", [620, y], [148, 160, 172]);
        y += 20;
        const visible = rows.slice(this.scroll);
        for (let i = 0; i < visible.length; i++) {
            if (y + 20 > h - 12) {
                break;
            }
            const row = visible[i];
            if (row["key"] === this.focus_name) {
                pygame.draw.rect(this.screen, [52, 72, 96], pygame.Rect(8, y - 2, w - 16, 20));
            }
            const color = this.color_for(row["key"]) || [220, 224, 228];
            this.blit(this.font_small, fit_text(this.font_small, row["name"], 250), [16, y], color);
            this.blit(this.font_small, row["faction"], [280, y], [180, 190, 200]);
            this.blit(this.font_small, fit_text(this.font_small, row["type"], 140), [370, y], [180, 190, 200]);
            this.blit(this.font_small, String(row["cost"]), [520, y], [220, 224, 228]);
            this.blit(this.font_small, String(row["chance_1944"]), [570, y], [220, 224, 228]);
            this.blit(this.font_small, String(row["chance_1945"]), [620, y], [220, 224, 228]);
            y += 20;
        }
    }
}

export function print_usage(): void {
    console.log("Usage: node ts_build/code/tools/squad_data_tool.js");
    console.log("  http://127.0.0.1:8080/play.html?tool=squad_data_tool");
    console.log("Opens a list and table of squad_data, with members resolved to soldiers and vehicles.");
    console.log("  --check          draw a few views to png files and exit");
    console.log("  --shots <folder> open a window, save the same views, and exit");
}

export function select_squad(tool: SquadReview, name: string): boolean {
    // focus one squad. returns False when that name is not in the table
    if (!py_in(tool.by_name, name)) {
        console.log("warning: sample squad missing: " + name);
        return false;
    }
    tool.show_only(name);
    tool.reveal_focus();
    return true;
}

export function save_view(tool: SquadReview, folder: string, filename: string): string {
    tool.render();
    // let the window map before the pixels are copied out
    if (tool.clock !== null) {
        pygame.event.pump();
        tool.render();
    }
    const out_path = path.join(folder, filename);
    pygame.image.save(tool.screen, out_path);
    console.log(out_path);
    return out_path;
}

export function render_sample_views(tool: SquadReview, folder: string): void {
    // three views: the squad list, one squad's roster, and the full table
    if (fs.existsSync(folder) === false || fs.statSync(folder).isDirectory() === false) {
        fs.mkdirSync(folder, { recursive: true });
    }

    tool.mode = "roster";
    tool.filter_text = "";
    tool.filter_faction = "all";
    tool.filter_category = "all";
    tool.filter_year = "any";
    tool.sort_column = "name";
    tool.sort_reverse = false;
    tool.scroll = 0;
    if (select_squad(tool, "German 1944 Rifle") === false && py_bool(tool.rows)) {
        tool.show_only(tool.rows[0]["key"]);
        tool.reveal_focus();
    }
    save_view(tool, folder, "squad_list.png");

    tool.mode = "roster";
    tool.filter_text = "";
    tool.scroll = 0;
    const found = select_squad(tool, "German Panzerjager Tiger P");
    if (found && py_in(tool.by_name, "German Panzerjager Tiger P camo1")) {
        tool.show_toggle("German Panzerjager Tiger P camo1");
        tool.focus_name = "German Panzerjager Tiger P";
        tool.reveal_focus();
    }
    save_view(tool, folder, "squad_detail.png");

    tool.mode = "table";
    tool.compared = [];
    tool.filter_text = "";
    tool.set_sort("cost");
    if (select_squad(tool, "Soviet T34-85") === false && py_bool(tool.filtered_rows())) {
        tool.show_only(tool.filtered_rows()[0]["key"]);
        tool.reveal_focus();
    }
    // table view is the whole list. keep the focus, drop the compare marks
    const focused = tool.focus_name;
    tool.compared = [];
    tool.focus_name = focused;
    save_view(tool, folder, "squad_table.png");

    let soldiers = 0;
    let vehicles = 0;
    let missing = 0;
    let flagged = 0;
    for (let i = 0; i < tool.rows.length; i++) {
        const row = tool.rows[i];
        soldiers += row["soldiers"];
        vehicles += row["vehicles"];
        missing += row["missing"];
        if (py_bool(row["flags"])) {
            flagged += 1;
        }
    }
    console.log("squads " + String(tool.rows.length));
    console.log("soldier members " + String(soldiers));
    console.log("vehicle members " + String(vehicles));
    console.log("missing members " + String(missing));
    console.log("squads with warnings " + String(flagged));
}

export function main(argv?: string[]): void {
    const args = argv === undefined ? process.argv.slice(2) : argv;
    let check = false;
    let shots = null;
    let index = 0;
    while (index < args.length) {
        const arg = args[index];
        if (arg === "--check") {
            check = true;
        } else if (arg === "--shots") {
            index += 1;
            if (index >= args.length) {
                console.log("--shots needs a folder");
                return;
            }
            shots = args[index];
        } else if (arg === "-h" || arg === "--help") {
            print_usage();
            return;
        } else {
            print_usage();
            return;
        }
        index += 1;
    }

    const rows = load_squads();
    let visible = shots !== null;
    if (check && shots === null) {
        visible = false;
    }
    const tool = new SquadReview(rows, visible || (check === false && shots === null));
    const wanted = url_object_name();
    if (wanted) {
        select_squad(tool, wanted);
    }
    if (shots !== null) {
        console.log("display " + pygame.display.get_driver());
        render_sample_views(tool, shots);
        return;
    }
    if (check) {
        const folder = process.env.SQUAD_TOOL_OUT === undefined ? "/tmp" : process.env.SQUAD_TOOL_OUT;
        render_sample_views(tool, folder);
        return;
    }

    if (is_browser()) {
        tool.studio = true;
        import("./squad_data_studio.js").then((studio) => {
            studio.mount_squad_studio(tool);
        }).catch((err) => {
            tool.report_error(err);
        });
    }

    // Node blocks here, same as the Python `while tool.quit is False`.
    // The browser runs that body once per frame (see pump_frames).
    pump_frames(() => {
        try {
            const events = pygame.event.get();
            for (let i = 0; i < events.length; i++) {
                try {
                    tool.handle_event(events[i]);
                } catch (err) {
                    tool.report_error(err);
                }
            }
            if (!tool.studio || tool.dirty) {
                tool.render();
            } else if (tool.studio_host && typeof tool.studio_host.refresh === "function") {
                tool.studio_host.refresh();
            }
            if (tool.clock) {
                tool.clock.tick(30);
            }
        } catch (err) {
            tool.report_error(err);
        }
        return tool.quit === false;
    });
}

const invoked = typeof process !== "undefined" && process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) {
    main();
}
