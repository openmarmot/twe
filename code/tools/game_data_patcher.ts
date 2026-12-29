/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Precise one-row edits for code/data/game_data.ts. Each table row stays
 * on its own line. Unedited fields keep their original on-disk text,
 * including compact spacing such as "0":69. No pygame, no DOM, no
 * filesystem writes.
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

export type FieldSpan = {
    key: string;
    value_start: number;
    value_end: number;
    value_text: string;
    value: any;
};

export type RowUpdate = {
    original_name: string;
    fields: any;
    baseline?: any;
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

function skip_ws(text: string, index: number): number {
    while (index < text.length && (text[index] === " " || text[index] === "\t")) {
        index += 1;
    }
    return index;
}

function read_json_string(text: string, index: number): [string, number] | null {
    if (text[index] !== "\"") {
        return null;
    }
    let cursor = index + 1;
    let raw = "\"";
    while (cursor < text.length) {
        const ch = text[cursor];
        raw += ch;
        if (ch === "\\") {
            cursor += 1;
            if (cursor >= text.length) {
                return null;
            }
            raw += text[cursor];
            cursor += 1;
            continue;
        }
        if (ch === "\"") {
            try {
                return [JSON.parse(raw), cursor + 1];
            } catch (_err) {
                return null;
            }
        }
        cursor += 1;
    }
    return null;
}

function read_json_value(text: string, index: number): [any, number, string] | null {
    const start = index;
    const ch = text[index];
    if (ch === "\"") {
        const parsed = read_json_string(text, index);
        if (parsed === null) {
            return null;
        }
        return [parsed[0], parsed[1], text.slice(start, parsed[1])];
    }
    if (ch === "{" || ch === "[") {
        const open = ch;
        const close = ch === "{" ? "}" : "]";
        let depth = 0;
        let cursor = index;
        let in_string = false;
        while (cursor < text.length) {
            const current = text[cursor];
            if (in_string) {
                if (current === "\\") {
                    cursor += 2;
                    continue;
                }
                if (current === "\"") {
                    in_string = false;
                }
                cursor += 1;
                continue;
            }
            if (current === "\"") {
                in_string = true;
            } else if (current === open) {
                depth += 1;
            } else if (current === close) {
                depth -= 1;
                if (depth === 0) {
                    const value_text = text.slice(start, cursor + 1);
                    try {
                        return [JSON.parse(value_text), cursor + 1, value_text];
                    } catch (_err) {
                        return null;
                    }
                }
            }
            cursor += 1;
        }
        return null;
    }
    let cursor = index;
    while (cursor < text.length && text[cursor] !== "," && text[cursor] !== "}" && text[cursor] !== " " && text[cursor] !== "\t") {
        cursor += 1;
    }
    const value_text = text.slice(start, cursor);
    try {
        return [JSON.parse(value_text), cursor, value_text];
    } catch (_err) {
        return null;
    }
}

export function field_spans(line: string): FieldSpan[] {
    const spans: FieldSpan[] = [];
    let index = line.indexOf("{");
    if (index === -1) {
        return spans;
    }
    index += 1;
    while (index < line.length) {
        index = skip_ws(line, index);
        if (line[index] === "}") {
            break;
        }
        const key_pair = read_json_string(line, index);
        if (key_pair === null) {
            break;
        }
        index = skip_ws(line, key_pair[1]);
        if (line[index] !== ":") {
            break;
        }
        index = skip_ws(line, index + 1);
        const value_pair = read_json_value(line, index);
        if (value_pair === null) {
            break;
        }
        spans.push({
            key: key_pair[0],
            value_start: index,
            value_end: value_pair[1],
            value_text: value_pair[2],
            value: value_pair[0],
        });
        index = skip_ws(line, value_pair[1]);
        if (line[index] === ",") {
            index += 1;
            continue;
        }
        break;
    }
    return spans;
}

export function row_key_order(line: string): string[] {
    return field_spans(line).map((span) => span.key);
}

export function rewrite_row_fields(line: string, updates: any): string {
    const spans = field_spans(line);
    let next = line;
    for (let i = spans.length - 1; i >= 0; i--) {
        const span = spans[i];
        if (!Object.prototype.hasOwnProperty.call(updates, span.key)) {
            continue;
        }
        if (!values_differ(span.value, updates[span.key])) {
            continue;
        }
        const value_text = JSON.stringify(updates[span.key]);
        next = next.slice(0, span.value_start) + value_text + next.slice(span.value_end);
    }
    return next;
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

export function table_row_lines(source: string, table: string): { line: string; row: any }[] {
    const bounds = table_bounds(source, table);
    const out = [];
    if (bounds === null) {
        return out;
    }
    const lines = source.slice(bounds[0], bounds[1]).split("\n");
    for (let i = 0; i < lines.length; i++) {
        const row = parse_row_line(lines[i]);
        if (row !== null) {
            out.push({ line: lines[i], row: row });
        }
    }
    return out;
}

export function replace_table_row(source: string, table: string, name: string, next_row: any): string {
    const found = find_table_row(source, table, name);
    if (found === null) {
        throw new Error(table + " has no row named " + name);
    }
    const lines = source.split("\n");
    lines[found.line_index] = rewrite_row_fields(found.line, next_row);
    return lines.join("\n");
}

export function disk_fields_match(disk_row: any, baseline: any, fields: string[]): boolean {
    if (disk_row == null || baseline == null) {
        return false;
    }
    for (let i = 0; i < fields.length; i++) {
        const field = fields[i];
        if (values_differ(disk_row[field], baseline[field])) {
            return false;
        }
    }
    return true;
}

export function apply_row_updates(
    source: string,
    table: string,
    updates: RowUpdate[],
    fields?: string[],
): GameDataPatch {
    let next = source;
    const warnings = [];
    const check_fields = fields || [];
    for (let i = 0; i < updates.length; i++) {
        const update = updates[i];
        const found = find_table_row(next, table, update.original_name);
        if (found === null) {
            warnings.push("missing row " + update.original_name);
            continue;
        }
        if (update.baseline && check_fields.length && disk_fields_match(found.row, update.baseline, check_fields) === false) {
            warnings.push(update.original_name + " on disk no longer matches the loaded row");
            continue;
        }
        const lines = next.split("\n");
        lines[found.line_index] = rewrite_row_fields(found.line, update.fields || {});
        next = lines.join("\n");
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
        if (field === "members") {
            if (row["members_disk"] !== undefined) {
                out[field] = row["members_disk"];
            } else if (typeof row["members"] === "string") {
                out[field] = row["members"];
            } else if (Array.isArray(row["members"])) {
                out[field] = row["members"].join(",");
            } else if (row["members_text"] !== undefined) {
                out[field] = String(row["members_text"]).replace(/, /g, ",");
            }
            continue;
        }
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
    const names = Object.keys(baseline);
    for (let i = 0; i < names.length; i++) {
        const loaded = names[i];
        const was = baseline[loaded];
        const now = current[loaded];
        if (!now || !was) {
            continue;
        }
        const row_name = name_of(was) || loaded;
        for (let f = 0; f < fields.length; f++) {
            const field = fields[f];
            if (!values_differ(was[field], now[field])) {
                continue;
            }
            changes.push({
                id: table + ":" + loaded + ":" + field,
                table: table,
                row_name: loaded,
                field: field,
                original: was[field],
                current: now[field],
                summary: row_name + " · " + field + ": " + String(was[field]) + " → " + String(now[field]),
            });
        }
    }
    return changes;
}

export function snippet_for_row(source_line: string | null, row: any, fields: string[]): string {
    const current = clone_row(row, fields);
    if (source_line) {
        return rewrite_row_fields(source_line, current).replace(/^\s+/, "").replace(/,$/, "");
    }
    return format_row_line(current, fields, false).trim();
}

export function snippet_for_rows(rows: any[], fields: string[]): string {
    const lines = [];
    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        lines.push(snippet_for_row(row["source_line"] || null, row, fields));
    }
    return lines.join("\n");
}

export function changed_field_summary(old_line: string, new_line: string): string[] {
    const before = field_spans(old_line);
    const after = field_spans(new_line);
    const after_map: any = {};
    for (let i = 0; i < after.length; i++) {
        after_map[after[i].key] = after[i];
    }
    const lines = [];
    for (let i = 0; i < before.length; i++) {
        const span = before[i];
        const next = after_map[span.key];
        if (!next || span.value_text === next.value_text) {
            continue;
        }
        lines.push(span.key + ": " + span.value_text + " → " + next.value_text);
    }
    return lines;
}

export function attach_source_lines(rows: any[], source: string, table: string): void {
    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const name = row["loaded_name"] || row["name"] || row["key"];
        const found = find_table_row(source, table, name);
        if (found) {
            row["source_line"] = found.line;
        }
    }
}
