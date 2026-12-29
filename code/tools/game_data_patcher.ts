/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Precise one-row edits for code/data/game_data.ts. Each table row stays
 * on its own line. No pygame, no DOM, no filesystem writes.
 */

import { diff_hunks, line_diff } from "./image_tool_patcher.js";

export const GAME_DATA_PATH = "code/data/game_data.ts";

export const SQUAD_FIELDS = [
    "faction",
    "name",
    "type",
    "cost",
    "members",
    "chance_1944",
    "chance_1945",
];

export const PROJECTILE_FIELDS = [
    "0",
    "500",
    "1000",
    "1500",
    "2000",
    "2500",
    "3000",
    "3500",
    "4000",
    "4500",
    "5000",
    "name",
    "diameter",
    "projectile_material",
    "case_material",
    "grain_weight",
    "velocity",
    "contact_effect",
    "shrapnel_count",
    "explosion_radius",
    "use",
    "notes",
    "he_filler_grams",
    "fragment_range",
];

export type GameDataChange = {
    id: string;
    table: string;
    row_name: string;
    field: string;
    original: any;
    current: any;
    summary: string;
};

export type GameDataPatch = {
    file_path: string;
    old_text: string;
    new_text: string;
    diff: { kind: string; text: string }[];
    hunks: { kind: string; text: string }[];
    warnings: string[];
};

function table_bounds(source: string, table: string): [number, number] | null {
    const open = "export const " + table + " = [";
    const start = source.indexOf(open);
    if (start === -1) {
        return null;
    }
    const body_start = start + open.length;
    const close = source.indexOf("] as ", body_start);
    if (close === -1) {
        return null;
    }
    return [body_start, close];
}

export function parse_row_line(line: string): any | null {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{")) {
        return null;
    }
    let text = trimmed;
    if (text.endsWith(",")) {
        text = text.slice(0, -1);
    }
    try {
        return JSON.parse(text);
    } catch (_err) {
        return null;
    }
}

export function row_key_order(line: string): string[] {
    const parsed = parse_row_line(line);
    if (parsed === null) {
        return [];
    }
    return Object.keys(parsed);
}

export function format_row_line(row: any, keys: string[], trailing_comma: boolean): string {
    const parts = [];
    const used: any = {};
    for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        if (!Object.prototype.hasOwnProperty.call(row, key)) {
            continue;
        }
        used[key] = true;
        parts.push(JSON.stringify(key) + ": " + JSON.stringify(row[key]));
    }
    const extra = Object.keys(row);
    for (let i = 0; i < extra.length; i++) {
        const key = extra[i];
        if (used[key]) {
            continue;
        }
        parts.push(JSON.stringify(key) + ": " + JSON.stringify(row[key]));
    }
    return "    {" + parts.join(", ") + "}" + (trailing_comma ? "," : "");
}

export function find_table_row(source: string, table: string, name: string): {
    line_index: number;
    line: string;
    row: any;
} | null {
    const bounds = table_bounds(source, table);
    if (bounds === null) {
        return null;
    }
    const before = source.slice(0, bounds[0]);
    const body = source.slice(bounds[0], bounds[1]);
    const start_line = before.split("\n").length - 1;
    const lines = body.split("\n");
    for (let i = 0; i < lines.length; i++) {
        const row = parse_row_line(lines[i]);
        if (row !== null && row.name === name) {
            return {
                line_index: start_line + i,
                line: lines[i],
                row: row,
            };
        }
    }
    return null;
}

export function replace_table_row(source: string, table: string, name: string, next_row: any): string {
    const found = find_table_row(source, table, name);
    if (found === null) {
        throw new Error(table + " has no row named " + name);
    }
    const lines = source.split("\n");
    const trailing = found.line.trim().endsWith(",");
    const keys = row_key_order(found.line);
    lines[found.line_index] = format_row_line(next_row, keys.length ? keys : Object.keys(next_row), trailing);
    return lines.join("\n");
}

export function apply_row_updates(
    source: string,
    table: string,
    updates: { original_name: string; row: any }[],
): GameDataPatch {
    let next = source;
    const warnings = [];
    for (let i = 0; i < updates.length; i++) {
        const update = updates[i];
        const found = find_table_row(next, table, update.original_name);
        if (found === null) {
            warnings.push("missing row " + update.original_name);
            continue;
        }
        next = replace_table_row(next, table, update.original_name, update.row);
    }
    const diff = line_diff(source, next);
    return {
        file_path: GAME_DATA_PATH,
        old_text: source,
        new_text: next,
        diff: diff,
        hunks: diff_hunks(diff, 2),
        warnings: warnings,
    };
}

export function clone_row(row: any, fields: string[]): any {
    const out: any = {};
    for (let i = 0; i < fields.length; i++) {
        const field = fields[i];
        if (Object.prototype.hasOwnProperty.call(row, field)) {
            out[field] = row[field];
        }
    }
    return out;
}

export function values_differ(left: any, right: any): boolean {
    if (left === right) {
        return false;
    }
    return JSON.stringify(left) !== JSON.stringify(right);
}

export function collect_row_changes(
    table: string,
    baseline: any,
    current: any,
    fields: string[],
    name_of: (row: any) => string,
): GameDataChange[] {
    const changes: GameDataChange[] = [];
    const names = Object.keys(current);
    for (let i = 0; i < names.length; i++) {
        const key = names[i];
        const now = current[key];
        const was = baseline[key];
        if (!now || !was) {
            continue;
        }
        const row_name = name_of(was);
        for (let f = 0; f < fields.length; f++) {
            const field = fields[f];
            if (!values_differ(was[field], now[field])) {
                continue;
            }
            changes.push({
                id: table + ":" + row_name + ":" + field,
                table: table,
                row_name: row_name,
                field: field,
                original: was[field],
                current: now[field],
                summary: row_name + " · " + field + ": " + String(was[field]) + " → " + String(now[field]),
            });
        }
    }
    return changes;
}

export function snippet_for_rows(rows: any[], fields: string[]): string {
    const lines = [];
    for (let i = 0; i < rows.length; i++) {
        lines.push(format_row_line(clone_row(rows[i], fields), fields, i < rows.length - 1));
    }
    return lines.join("\n");
}
