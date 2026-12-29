/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Review tool for the projectile_data table in data/game_data.ts.
 * Draws each round's stored penetration columns, which is what the game
 * interpolates at impact. Velocity is stored on the row and is not applied.
 *
 * Range columns are game units, every 500 from 0 through 5000.
 * Cannon rows use a compressed scale of about 2 game units per meter
 * (column 1000 is about 500 m, column 2000 is about 1000 m).
 * Rifle and machine-gun rows share those columns and are not on that scale.
 *
 * Usage (from the repo root, code/, or code/tools/):
 *     node ts_build/code/tools/projectile_data_tool.js
 *
 * click a round to plot it. click again to remove it from the comparison.
 * click a chart legend name to inspect a plotted round without removing it.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import * as math from "../ts_compat/math.js";
import { py_floordiv, py_int } from "../ts_compat/python_semantics.js";
import { py_bool, py_fixed, py_float, py_in, py_list_remove, py_sort_inplace, py_str, py_sum } from "../ts_compat/py_runtime.js";
import { pygame, pump_frames } from "../ts_compat/tools_pygame.js";
import * as sqlite3 from "../ts_compat/tools_db.js";
import {
    PROJECTILE_FIELDS,
    attach_source_lines,
    clone_row,
    collect_row_changes,
    snippet_for_rows,
} from "./game_data_patcher.js";
import { is_browser, point_in_rect, url_object_name } from "./data_tool_studio.js";

// hide the pygame startup line. this has to be set before pygame is imported.
// ESM evaluates imports first, so tools_pygame.ts sets the variable.

export const RANGE_COLUMNS = [0, 500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000];
export const ARMOR_GUIDES = [20, 40, 60, 80, 100, 120, 150, 200];
export const MAX_PLOT = 12;

export const SCREEN_W = 1440;
export const SCREEN_H = 960;
export const MARGIN = 12;
export const TOP_H = 86;
export const DETAIL_H = 158;
export const HELP_H = 22;
export const BODY_Y = MARGIN + TOP_H + 8;
export const BODY_H = SCREEN_H - BODY_Y - DETAIL_H - HELP_H - 16;
export const DETAIL_Y = BODY_Y + BODY_H + 8;
export const LIST_W = 478;
export const LIST_HEADER_H = 28;
export const TABLE_HEADER_H = 40;
export const LIST_ROW_H = 24;
export const TABLE_ROW_H = 22;

export const BG = [236, 233, 226];
export const PANEL = [252, 251, 247];
export const INK = [42, 40, 36];
export const MUTED = [110, 104, 96];
export const LINE = [196, 190, 180];
export const GRID = [226, 222, 214];
export const ACCENT = [36, 72, 112];
export const WARN = [140, 72, 24];
export const FOCUS = [255, 244, 214];
export const WHITE = [255, 255, 255];

export const PLOT_COLORS = [
    [31, 119, 180],
    [214, 39, 40],
    [44, 160, 44],
    [230, 120, 14],
    [148, 103, 189],
    [140, 86, 75],
    [190, 70, 150],
    [16, 150, 166],
    [150, 150, 30],
    [80, 80, 80],
    [0, 120, 120],
    [170, 70, 40],
];

export function studio_plot_color(color: any): any {
    if (!color) {
        return color;
    }
    const peak = Math.max(color[0], color[1], color[2]);
    if (peak >= 170) {
        return color;
    }
    const scale = 170 / Math.max(peak, 1);
    return [
        Math.min(255, Math.round(color[0] * scale)),
        Math.min(255, Math.round(color[1] * scale)),
        Math.min(255, Math.round(color[2] * scale)),
    ];
}

export const SCALE_NOTE = (
    "Bottom numbers are game units. Gray numbers are meters for cannon rows only "
    + "(1000 units is about 500 m). Rifle and machine-gun rows share the columns and "
    + "are not on that meter scale. Lines are the in-game interpolation between columns."
);

// tsc writes this file under ts_build/. Walk up to the source code/ directory
// that holds data/ and engine/, which is what Python's __file__ points at.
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

export function database_path(): string {
    // default game_data.ts next to this script's code directory
    const code_dir = code_directory();
    return path.join(code_dir, "data", "game_data.ts");
}

export function load_projectiles(db_path?: string): any[] {
    // read projectile_data. one dict per row, plus a pen list aligned to RANGE_COLUMNS
    const data_path = db_path === undefined ? database_path() : db_path;
    if (fs.existsSync(data_path) === false) {
        console.log("game data not found: " + data_path);
        process.exit(1);
    }

    const connection = sqlite3.connect(data_path);
    connection.row_factory = sqlite3.Row;
    const cursor = connection.cursor();
    cursor.execute("SELECT * FROM projectile_data");
    const columns = [];
    for (let i = 0; i < cursor.description.length; i++) {
        columns.push(cursor.description[i][0]);
    }
    for (let d = 0; d < RANGE_COLUMNS.length; d++) {
        const distance = RANGE_COLUMNS[d];
        if (!py_in(columns, String(distance))) {
            console.log("projectile_data is missing column " + String(distance));
            connection.close();
            process.exit(1);
        }
    }

    const rows = [];
    const seen: any = {};
    const records = cursor.fetchall();
    for (let r = 0; r < records.length; r++) {
        const record = records[r];
        const item: any = {};
        for (let c = 0; c < columns.length; c++) {
            const column = columns[c];
            item[column] = record[column];
        }
        const pen = [];
        for (let d = 0; d < RANGE_COLUMNS.length; d++) {
            const distance = RANGE_COLUMNS[d];
            let value = item[String(distance)];
            if (value === null || value === undefined) {
                value = 0;
            }
            pen.push(value);
        }
        item["pen"] = pen;
        let last = null;
        for (let index = 0; index < pen.length; index++) {
            const value = pen[index];
            if (value > 0) {
                last = RANGE_COLUMNS[index];
            }
        }
        item["last_positive"] = last;
        item["diameter_value"] = py_float(item["diameter"]);
        const name = item["name"];
        if (py_in(seen, name)) {
            console.log("warning: duplicate projectile name " + name);
        }
        seen[name] = true;
        rows.push(item);
    }
    connection.close();
    return rows;
}

export function format_diameter(value: any): string {
    // 7.62 stays 7.62, 88 stays 88
    let text = py_fixed(py_float(value), 2);
    while (text.length > 0 && text[text.length - 1] === "0") {
        text = text.slice(0, -1);
    }
    while (text.length > 0 && text[text.length - 1] === ".") {
        text = text.slice(0, -1);
    }
    return text;
}

export function heat_color(value: any): number[] {
    // fixed color scale so 80 mm looks the same in every view
    if (value === null || value === undefined || value <= 0) {
        return [232, 230, 224];
    }
    const stops: any[] = [
        [0, [232, 230, 224]],
        [15, [255, 236, 196]],
        [40, [247, 184, 96]],
        [80, [224, 96, 62]],
        [130, [176, 42, 40]],
        [200, [110, 18, 28]],
        [250, [64, 8, 16]],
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
    // dark text on pale cells, light text on deep red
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

export function curve_flags(row: any): string[] {
    // short review notes that are properties of the stored columns
    const flags = [];
    const pen = row["pen"];
    for (let index = 1; index < pen.length; index++) {
        if (pen[index] > pen[index - 1]) {
            flags.push("penetration rises at " + String(RANGE_COLUMNS[index]));
            break;
        }
    }
    const effect = row["contact_effect"];
    if (!py_in(["none", "explosion", "internal_burst"], effect)) {
        flags.push("contact effect spawns " + effect);
    }
    return flags;
}

export function series_end(pen: any[]): number {
    // last index to draw. keep the first zero so the drop off the chart is visible
    let any_positive = false;
    for (let i = 0; i < pen.length; i++) {
        if (pen[i] > 0) {
            any_positive = true;
            break;
        }
    }
    if (!any_positive) {
        return 0;
    }
    let last = pen.length - 1;
    while (last > 0 && pen[last] <= 0) {
        last -= 1;
    }
    return Math.min(pen.length - 1, last + 1);
}

export function axis_max(peak: number): number {
    // round the penetration axis up so small arms and cannon shots both read.
    //
    // A 4% pad keeps the top point off the border. 237 mm stays on a 250 axis.
    const padded = Math.max(peak, 1) * 1.04;
    const limits = [10, 20, 40, 60, 80, 100, 120, 150, 200, 250];
    for (let i = 0; i < limits.length; i++) {
        const limit = limits[i];
        if (padded <= limit) {
            return limit;
        }
    }
    return py_int(math.ceil(padded / 50.0) * 50);
}

export function y_tick_step(y_max: number): number {
    if (y_max <= 20) {
        return 5;
    }
    if (y_max <= 80) {
        return 10;
    }
    if (y_max <= 120) {
        return 20;
    }
    return 50;
}

export function draw_dashed_hline(surface: any, color: any, x0: number, x1: number, y: number, dash: number = 7, gap: number = 5): void {
    let x = py_int(x0);
    x1 = py_int(x1);
    y = py_int(y);
    while (x < x1) {
        pygame.draw.line(surface, color, [x, y], [Math.min(x + dash, x1), y], 1);
        x += dash + gap;
    }
}

export class ProjectileReview {
    // pygame browser for projectile_data penetration columns

    rows: any[];
    by_name: any;
    filter_text: string;
    filter_use: string;
    filter_size: string;
    mode: string;
    armor_guides: boolean;
    plotted: any[];
    plot_color_index: any;
    focus_name: any;
    sort_column: string;
    sort_reverse: boolean;
    scroll: number;
    status: string;
    hover_distance: any;
    plot_box: any;
    y_max: any;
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
            this.by_name[row["name"]] = row;
        }
        this.studio = false;
        this.screen_w = SCREEN_W;
        this.screen_h = SCREEN_H;
        this.baseline = {};
        this.snapshot_baseline();
        this.activity_log = [];
        this.last_error = "";
        this.last_error_logged = "";
        this.studio_host = null;
        this.dirty = true;
        this.prepare_identities();

        this.filter_text = "";
        this.filter_use = "all";
        this.filter_size = "all";
        this.mode = "curves";
        this.armor_guides = true;
        this.plotted = [];
        this.plot_color_index = {};
        this.focus_name = null;
        this.sort_column = "diameter";
        this.sort_reverse = false;
        this.scroll = 0;
        this.status = "";
        this.hover_distance = null;
        this.plot_box = null;
        this.y_max = null;
        this.hot = [];
        this.quit = false;

        if (visible) {
            this.screen = pygame.display.set_mode([SCREEN_W, SCREEN_H]);
            pygame.display.set_caption("TWE projectile data");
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
        if (key === "name") {
            return row["name"].toLowerCase();
        }
        if (key === "diameter") {
            return row["diameter_value"];
        }
        if (key === "use") {
            return row["use"];
        }
        if (key === "contact_effect") {
            return row["contact_effect"];
        }
        if (key === "last_positive") {
            if (row["last_positive"] === null || row["last_positive"] === undefined) {
                return -1;
            }
            return row["last_positive"];
        }
        const range_keys = [];
        for (let i = 0; i < RANGE_COLUMNS.length; i++) {
            range_keys.push(String(RANGE_COLUMNS[i]));
        }
        if (py_in(range_keys, key)) {
            return row["pen"][RANGE_COLUMNS.indexOf(py_int(key))];
        }
        return row["name"].toLowerCase();
    }

    ordered_rows(): any[] {
        const rows = this.rows.slice();
        py_sort_inplace(rows, (row: any) => [this.sort_value(row), row["name"].toLowerCase()], this.sort_reverse);
        return rows;
    }

    matches(row: any, query: string): boolean {
        const haystack = [
            row["name"],
            py_str(row["projectile_material"]),
            py_str(row["case_material"]),
            py_str(row["contact_effect"]),
            py_str(row["use"]),
            py_str(row["notes"] || ""),
            format_diameter(row["diameter_value"]),
            py_str(row["id"]),
        ].join(" ").toLowerCase();
        return py_in(haystack, query);
    }

    filtered_rows(): any[] {
        const query = this.filter_text.trim().toLowerCase();
        const result = [];
        const ordered = this.ordered_rows();
        for (let i = 0; i < ordered.length; i++) {
            const row = ordered[i];
            if (this.filter_use !== "all" && row["use"] !== this.filter_use) {
                continue;
            }
            const diameter = row["diameter_value"];
            if (this.filter_size === "small" && diameter >= 20) {
                continue;
            }
            if (this.filter_size === "cannon" && diameter < 20) {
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
            names.push(filtered[i]["name"]);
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
            names.push(rows[i]["name"]);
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

    plot_only(name: string): void {
        this.plotted = [name];
        this.focus_name = name;
        this.status = "";
    }

    plot_toggle(name: string): void {
        if (py_in(this.plotted, name)) {
            py_list_remove(this.plotted, name);
            if (this.focus_name === name) {
                if (this.plotted.length) {
                    this.focus_name = this.plotted[this.plotted.length - 1];
                } else {
                    this.focus_name = null;
                }
            }
            this.status = "";
            return;
        }
        if (this.plotted.length >= MAX_PLOT) {
            this.status = "limit is " + String(MAX_PLOT) + " curves. remove one first";
            this.focus_name = name;
            return;
        }
        this.plotted.push(name);
        this.focus_name = name;
        this.status = "";
    }

    inspect_round(name: string): void {
        if (!this.by_name[name]) {
            return;
        }
        this.focus_name = name;
        if (py_in(this.plotted, name)) {
            this.status = "";
            return;
        }
        if (this.plotted.length >= MAX_PLOT) {
            this.status = "limit is " + String(MAX_PLOT) + " curves. remove one first";
            return;
        }
        this.plotted.push(name);
        this.status = "";
    }

    plot_clear(): void {
        this.plotted = [];
        this.focus_name = null;
        this.status = "";
    }

    plot_visible(): void {
        const rows = this.filtered_rows();
        if (!py_bool(rows)) {
            this.status = "nothing matches the filter";
            return;
        }
        this.plotted = [];
        const take = rows.slice(0, MAX_PLOT);
        for (let i = 0; i < take.length; i++) {
            this.plotted.push(take[i]["name"]);
        }
        this.focus_name = this.plotted[0];
        if (rows.length > MAX_PLOT) {
            this.status = (
                "plotted " + String(MAX_PLOT) + " of " + String(rows.length)
                + " matching rounds. narrow the filter to see the rest"
            );
        } else {
            this.status = "";
        }
    }

    plot_key(name: string): string {
        const row = this.by_name[name] || this.row_by_loaded(name);
        if (row) {
            return row["loaded_name"] || row["name"];
        }
        return name;
    }

    next_plot_color_index(): number {
        const used: any = {};
        const keys = Object.keys(this.plot_color_index);
        for (let i = 0; i < keys.length; i++) {
            used[this.plot_color_index[keys[i]]] = true;
        }
        for (let i = 0; i < PLOT_COLORS.length; i++) {
            if (!used[i]) {
                return i;
            }
        }
        return this.plotted.length % PLOT_COLORS.length;
    }

    sync_plot_colors(): void {
        const live: any = {};
        for (let i = 0; i < this.plotted.length; i++) {
            live[this.plot_key(this.plotted[i])] = true;
        }
        const keys = Object.keys(this.plot_color_index);
        for (let i = 0; i < keys.length; i++) {
            if (!live[keys[i]]) {
                delete this.plot_color_index[keys[i]];
            }
        }
        for (let i = 0; i < this.plotted.length; i++) {
            const key = this.plot_key(this.plotted[i]);
            if (this.plot_color_index[key] === undefined) {
                this.plot_color_index[key] = this.next_plot_color_index();
            }
        }
    }

    color_for(name: string): any {
        if (!py_in(this.plotted, name)) {
            this.sync_plot_colors();
            return null;
        }
        this.sync_plot_colors();
        const index = this.plot_color_index[this.plot_key(name)];
        const color = PLOT_COLORS[index % PLOT_COLORS.length];
        if (this.studio) {
            return studio_plot_color(color);
        }
        return color;
    }

    set_sort(key: string): void {
        if (this.sort_column === key) {
            this.sort_reverse = !this.sort_reverse;
        } else {
            this.sort_column = key;
            // text reads A to Z first. numbers read high to low first
            this.sort_reverse = !py_in(["name", "use", "contact_effect"], key);
        }
        this.scroll = 0;
    }

    mark_header(rect: any, key: string): void {
        // tint the sorted column. a text arrow does not fit in the range columns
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
        const hit = this.hit(pos);
        const action = hit[0];
        const payload = hit[1];
        if (action === null) {
            return;
        }
        if (action === "use") {
            this.filter_use = payload;
            this.scroll = 0;
        } else if (action === "size") {
            this.filter_size = payload;
            this.scroll = 0;
        } else if (action === "mode") {
            this.mode = payload;
            this.hover_distance = null;
            this.reveal_focus();
        } else if (action === "armor") {
            this.armor_guides = !this.armor_guides;
        } else if (action === "plot_visible") {
            this.plot_visible();
        } else if (action === "sort") {
            this.set_sort(payload);
        } else if (action === "row") {
            if (toggle) {
                this.plot_toggle(payload);
            } else {
                this.plot_only(payload);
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
        if (event.type === pygame.MOUSEMOTION) {
            this.hover_distance = this.hover_column(event.pos);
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
            this.plot_visible();
        } else if (event.key === pygame.K_ESCAPE) {
            if (py_bool(this.filter_text)) {
                this.filter_text = "";
                this.scroll = 0;
            } else {
                this.plotted = [];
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
                this.focus_name = rows[0]["name"];
            }
        } else if (event.key === pygame.K_END) {
            const rows = this.filtered_rows();
            if (py_bool(rows)) {
                this.focus_name = rows[rows.length - 1]["name"];
                this.reveal_focus();
            }
        } else if (event.key === pygame.K_RETURN || event.key === pygame.K_KP_ENTER) {
            if (this.focus_name === null || this.focus_name === undefined) {
                return;
            }
            if (mods & pygame.KMOD_SHIFT) {
                this.plot_toggle(this.focus_name);
            } else {
                this.plot_only(this.focus_name);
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
        // border_radius is pygame's 5th positional (width stays 0, filled)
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

    render_top(): void {
        this.blit(this.font_title, "projectile data", [MARGIN, 12], INK);
        const shown = this.filtered_rows().length;
        let count = String(shown) + " of " + String(this.rows.length) + " shown";
        if (py_bool(this.plotted)) {
            count += "    " + String(this.plotted.length) + " plotted";
        }
        this.blit(this.font_small, count, [MARGIN, 42], MUTED);
        // status is drawn on the help line so a long warning has the full width

        const search = pygame.Rect(210, 14, 270, 26);
        pygame.draw.rect(this.screen, WHITE, search, 0, 5);
        pygame.draw.rect(this.screen, LINE, search, 1, 5);
        let shown_text: string;
        let color: any;
        if (py_bool(this.filter_text)) {
            shown_text = fit_text(this.font, this.filter_text, search.width - 16);
            color = INK;
        } else {
            shown_text = "name, material, notes";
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
        const use_items: any[] = [["all", "all"], ["ap", "ap"], ["at", "at"], ["both", "both"]];
        for (let i = 0; i < use_items.length; i++) {
            const value = use_items[i][0];
            const label = use_items[i][1];
            x += this.chip(label, x, 14, this.filter_use === value, "use", value) + 6;
        }

        const mode_labels: any[] = [["curves", "curves"], ["table", "table"]];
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
        const size_items: any[] = [
            ["all", "all calibers"],
            ["small", "< 20 mm"],
            ["cannon", ">= 20 mm"],
        ];
        for (let i = 0; i < size_items.length; i++) {
            const value = size_items[i][0];
            const label = size_items[i][1];
            x += this.chip(label, x, 50, this.filter_size === value, "size", value) + 6;
        }

        const right_labels: any[] = [];
        if (this.armor_guides) {
            right_labels.push(["armor lines", "armor", true]);
        } else {
            right_labels.push(["armor lines", "armor", false]);
        }
        const plot_label = "plot shown (" + String(shown) + ")";
        right_labels.push([plot_label, "plot_visible", false]);
        const right_widths = [];
        for (let i = 0; i < right_labels.length; i++) {
            right_widths.push(text_width(this.font, right_labels[i][0]) + 18);
        }
        let right_x = SCREEN_W - MARGIN - py_sum(right_widths) - 6;
        for (let index = 0; index < right_labels.length; index++) {
            const label = right_labels[index][0];
            const action = right_labels[index][1];
            const active = right_labels[index][2];
            this.chip(label, right_x, 50, active, action, null);
            right_x += right_widths[index] + 6;
        }
    }

    list_header_rects(panel: any): any[] {
        // column headers inside the round list. values are (key, label, rect)
        const y = panel.y;
        const height = LIST_HEADER_H;
        const specs: any[] = [
            ["name", "name", 10, 236],
            ["diameter", "mm", 246, 48],
            ["use", "use", 294, 44],
            ["0", "pen0", 338, 64],
            ["last_positive", "holds", 402, 64],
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
            this.blit_in(this.font_small, label, rect, MUTED, "left");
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
            const color = this.color_for(row["name"]);
            if (row["name"] === this.focus_name) {
                pygame.draw.rect(this.screen, FOCUS, row_rect);
            }
            if (color !== null) {
                pygame.draw.rect(
                    this.screen, color,
                    pygame.Rect(panel.x + 1, y + 3, 8, LIST_ROW_H - 6),
                );
            }
            const name = fit_text(this.font, row["name"], 220);
            let name_color = INK;
            if (color !== null) {
                name_color = color;
            }
            this.blit(this.font, name, [panel.x + 14, y + 4], name_color);
            this.blit_in(
                this.font_small,
                format_diameter(row["diameter_value"]),
                pygame.Rect(panel.x + 246, y, 48, LIST_ROW_H),
                MUTED, "left",
            );
            this.blit_in(
                this.font_small, row["use"],
                pygame.Rect(panel.x + 294, y, 44, LIST_ROW_H),
                MUTED, "left",
            );
            const pen0 = String(row["pen"][0]);
            this.blit_in(
                this.font, pen0,
                pygame.Rect(panel.x + 338, y, 64, LIST_ROW_H),
                INK, "left",
            );
            let hold: string;
            if (row["last_positive"] === null || row["last_positive"] === undefined) {
                hold = "-";
            } else {
                hold = String(row["last_positive"]);
            }
            this.blit_in(
                this.font_small, hold,
                pygame.Rect(panel.x + 402, y, 64, LIST_ROW_H),
                MUTED, "left",
            );
            this.hot.push([row_rect, "row", row["name"]]);
            y += LIST_ROW_H;
        }
        this.screen.set_clip(null);

        if (!py_bool(rows)) {
            this.blit(this.font, "no rounds match", [panel.x + 14, body.y + 12], MUTED);
        }
    }

    table_columns(panel: any): any[] {
        const range_w = 50;
        const range_total = range_w * RANGE_COLUMNS.length;
        const fixed_rest = panel.width - range_total;
        const name_w = py_int(fixed_rest * 0.46);
        const mm_w = 52;
        const use_w = 46;
        const effect_w = fixed_rest - name_w - mm_w - use_w;
        const columns: any[] = [
            ["name", "name", name_w],
            ["diameter", "mm", mm_w],
            ["use", "use", use_w],
            ["contact_effect", "effect", effect_w],
        ];
        for (let i = 0; i < RANGE_COLUMNS.length; i++) {
            const distance = RANGE_COLUMNS[i];
            columns.push([String(distance), String(distance), range_w]);
        }
        const laid = [];
        let x = panel.x;
        for (let i = 0; i < columns.length; i++) {
            const key = columns[i][0];
            const label = columns[i][1];
            const width = columns[i][2];
            // give leftover pixels to the last range column
            laid.push([key, label, pygame.Rect(x, panel.y, width, TABLE_HEADER_H)]);
            x += width;
        }
        const overflow = panel.right - x;
        if (py_bool(laid) && overflow !== 0) {
            const last = laid[laid.length - 1][2];
            laid[laid.length - 1] = [laid[laid.length - 1][0], laid[laid.length - 1][1], pygame.Rect(last.x, last.y, last.width + overflow, last.height)];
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
            if (key === "name" || key === "contact_effect") {
                align = "left";
            } else {
                align = "center";
            }
            this.blit_in(this.font_small, label, pygame.Rect(rect.x, rect.y, rect.width, 20), MUTED, align);
            if (/^\d+$/.test(key)) {
                const meters = String(py_floordiv(py_int(key), 2)) + " m";
                const meter_rect = pygame.Rect(rect.x, rect.y + 18, rect.width, 18);
                this.blit_in(this.font_small, meters, meter_rect, [168, 164, 156], "center");
            }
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
            if (row["name"] === this.focus_name) {
                pygame.draw.rect(this.screen, FOCUS, row_rect);
            }
            const color = this.color_for(row["name"]);
            if (color !== null) {
                pygame.draw.rect(this.screen, color, pygame.Rect(panel.x + 1, y + 3, 8, TABLE_ROW_H - 6));
            }
            for (let c = 0; c < columns.length; c++) {
                const key = columns[c][0];
                const header = columns[c][2];
                const cell = pygame.Rect(header.x, y, header.width, TABLE_ROW_H);
                if (key === "name") {
                    const label = fit_text(this.font_small, row["name"], cell.width - 16);
                    const ink = color !== null ? color : INK;
                    this.blit_in(this.font_small, label, cell, ink, "left");
                } else if (key === "diameter") {
                    this.blit_in(this.font_small, format_diameter(row["diameter_value"]), cell, INK, "center");
                } else if (key === "use") {
                    this.blit_in(this.font_small, row["use"], cell, INK, "center");
                } else if (key === "contact_effect") {
                    const label = fit_text(this.font_small, row["contact_effect"], cell.width - 10);
                    this.blit_in(this.font_small, label, cell, MUTED, "left");
                } else {
                    const value = row["pen"][RANGE_COLUMNS.indexOf(py_int(key))];
                    const fill = heat_color(value);
                    const inset = pygame.Rect(cell.x + 1, cell.y + 1, cell.width - 2, cell.height - 2);
                    pygame.draw.rect(this.screen, fill, inset);
                    this.blit_in(this.font_small, String(value), cell, readable_ink(fill), "center");
                }
            }
            this.hot.push([row_rect, "row", row["name"]]);
            y += TABLE_ROW_H;
        }
        this.screen.set_clip(null);
        if (!py_bool(rows)) {
            this.blit(this.font, "no rounds match", [panel.x + 14, body.y + 12], MUTED);
        }
    }

    layout_legend(width: number): any[] {
        const chips = [];
        if (!py_bool(this.plotted)) {
            return [chips, 0];
        }
        let x = 0;
        let y = 0;
        const line_h = 20;
        for (let i = 0; i < this.plotted.length; i++) {
            const name = this.plotted[i];
            let label = name;
            let chip_w = 22 + text_width(this.font_small, label);
            if (chip_w > width) {
                label = fit_text(this.font_small, label, width - 22);
                chip_w = width;
            }
            if (x > 0 && x + chip_w > width) {
                x = 0;
                y += line_h;
            }
            chips.push([name, label, x, y, chip_w]);
            x += chip_w + 8;
        }
        return [chips, y + line_h];
    }

    hover_column(pos: any): any {
        const box = this.plot_box;
        if (box === null || box === undefined || point_in_rect(box, pos) === false) {
            return null;
        }
        if (box.width <= 0) {
            return null;
        }
        let fraction = (pos[0] - box.left) / box.width;
        fraction = Math.min(1, Math.max(0, fraction));
        const distance = fraction * RANGE_COLUMNS[RANGE_COLUMNS.length - 1];
        let nearest = RANGE_COLUMNS[0];
        let nearest_gap = Math.abs(distance - nearest);
        for (let i = 0; i < RANGE_COLUMNS.length; i++) {
            const value = RANGE_COLUMNS[i];
            const gap = Math.abs(distance - value);
            if (gap < nearest_gap) {
                nearest = value;
                nearest_gap = gap;
            }
        }
        return nearest;
    }

    chart_point(box: any, y_max: number, distance: number, pen: number): number[] {
        const x = box.x + (distance / RANGE_COLUMNS[RANGE_COLUMNS.length - 1]) * box.width;
        const y = box.bottom - (pen / y_max) * box.height;
        return [py_int(x), py_int(y)];
    }

    render_chart(): void {
        const panel = pygame.Rect(MARGIN + LIST_W + 10, BODY_Y, SCREEN_W - LIST_W - MARGIN * 2 - 10, BODY_H);
        pygame.draw.rect(this.screen, PANEL, panel);
        pygame.draw.rect(this.screen, LINE, panel, 1);

        this.blit(this.font, "penetration (mm)", [panel.x + 12, panel.y + 6], INK);
        const legend_pair = this.layout_legend(panel.width - 24);
        const legend = legend_pair[0];
        const legend_h = legend_pair[1];
        const legend_top = panel.y + 30;
        for (let i = 0; i < legend.length; i++) {
            const name = legend[i][0];
            const label = legend[i][1];
            const lx = legend[i][2];
            const ly = legend[i][3];
            const chip_w = legend[i][4];
            const color = this.color_for(name);
            const chip = pygame.Rect(panel.x + 12 + lx, legend_top + ly, chip_w, 18);
            if (name === this.focus_name) {
                pygame.draw.rect(this.screen, FOCUS, chip, 0, 3);
            }
            pygame.draw.rect(this.screen, color, pygame.Rect(chip.x, chip.y + 4, 10, 10));
            this.blit(this.font_small, label, [chip.x + 14, chip.y + 2], color);
            this.hot.push([chip, "focus", name]);
        }

        let plot_top: number;
        if (legend_h === 0) {
            plot_top = panel.y + 32;
        } else {
            plot_top = legend_top + legend_h + 14;
        }

        const caption_lines = wrap_text(this.font_small, SCALE_NOTE, panel.width - 70);
        const caption_h = 14 * caption_lines.length;
        // left pad for the mm ticks, right pad for the armor-line labels
        const plot = pygame.Rect(panel.x + 52, plot_top, panel.width - 52 - 40, panel.bottom - plot_top - caption_h - 40);
        plot.height = Math.max(plot.height, 80);
        this.plot_box = plot;

        let peak = 0;
        for (let i = 0; i < this.plotted.length; i++) {
            const name = this.plotted[i];
            if (!this.by_name[name] || !this.by_name[name]["pen"]) {
                continue;
            }
            const pen = this.by_name[name]["pen"];
            for (let p = 0; p < pen.length; p++) {
                const value = pen[p];
                if (value > peak) {
                    peak = value;
                }
            }
        }
        if (!py_bool(this.plotted)) {
            peak = 200;
        }
        const y_max = axis_max(peak);
        this.y_max = y_max;

        pygame.draw.rect(this.screen, WHITE, plot);
        pygame.draw.rect(this.screen, LINE, plot, 1);

        const step = y_tick_step(y_max);
        let value = 0;
        while (value <= y_max) {
            const y = this.chart_point(plot, y_max, 0, value)[1];
            pygame.draw.line(this.screen, GRID, [plot.left, y], [plot.right, y], 1);
            const label = String(value);
            this.blit(
                this.font_small, label,
                [plot.left - 8 - text_width(this.font_small, label), y - 7],
                MUTED,
            );
            value += step;
        }

        for (let i = 0; i < RANGE_COLUMNS.length; i++) {
            const distance = RANGE_COLUMNS[i];
            const x = this.chart_point(plot, y_max, distance, 0)[0];
            pygame.draw.line(this.screen, GRID, [x, plot.top], [x, plot.bottom], 1);
            if (distance % 1000 === 0) {
                const label = String(distance);
                this.blit(
                    this.font_small, label,
                    [x - py_floordiv(text_width(this.font_small, label), 2), plot.bottom + 4],
                    MUTED,
                );
                const meters = String(py_floordiv(distance, 2)) + " m";
                this.blit(
                    this.font_small, meters,
                    [x - py_floordiv(text_width(this.font_small, meters), 2), plot.bottom + 18],
                    [168, 164, 156],
                );
            }
        }

        if (this.armor_guides) {
            let last_label_y = -100;
            for (let i = 0; i < ARMOR_GUIDES.length; i++) {
                const thickness = ARMOR_GUIDES[i];
                if (thickness >= y_max) {
                    continue;
                }
                const y = this.chart_point(plot, y_max, 0, thickness)[1];
                draw_dashed_hline(this.screen, [186, 150, 132], plot.left, plot.right, y);
                if (Math.abs(y - last_label_y) < 12) {
                    continue;
                }
                const label = String(thickness);
                this.blit(this.font_small, label, [plot.right + 6, y - 8], [160, 110, 90]);
                last_label_y = y;
            }
        }

        if (!py_bool(this.plotted)) {
            const hint = "Click a round to plot its penetration. Shift-click to compare.";
            const hint_x = plot.centerx - py_floordiv(text_width(this.font, hint), 2);
            this.blit(this.font, hint, [hint_x, plot.centery - 8], MUTED);
        } else {
            const ordered = [];
            for (let i = 0; i < this.plotted.length; i++) {
                const name = this.plotted[i];
                if (name !== this.focus_name) {
                    ordered.push(name);
                }
            }
            if (py_in(this.plotted, this.focus_name)) {
                ordered.push(this.focus_name);
            }
            for (let n = 0; n < ordered.length; n++) {
                const name = ordered[n];
                const row = this.by_name[name];
                const end = series_end(row["pen"]);
                const points = [];
                for (let index = 0; index < end + 1; index++) {
                    points.push(this.chart_point(plot, y_max, RANGE_COLUMNS[index], row["pen"][index]));
                }
                const width = name === this.focus_name ? 3 : 2;
                if (points.length >= 2) {
                    pygame.draw.lines(this.screen, this.color_for(name), false, points, width);
                }
                for (let p = 0; p < points.length; p++) {
                    pygame.draw.circle(this.screen, this.color_for(name), points[p], 3);
                }
            }
        }

        for (let index = 0; index < caption_lines.length; index++) {
            const line = caption_lines[index];
            this.blit(this.font_small, line, [plot.x, plot.bottom + 36 + index * 14], MUTED);
        }

        this.render_hover(plot, y_max);
    }

    render_hover(plot: any, y_max: number): void {
        if (this.hover_distance === null || this.hover_distance === undefined || this.mode !== "curves") {
            return;
        }
        if (this.plot_box === null || this.plot_box === undefined) {
            return;
        }
        const x = this.chart_point(plot, y_max, this.hover_distance, 0)[0];
        pygame.draw.line(this.screen, ACCENT, [x, plot.top], [x, plot.bottom], 1);
        const meters = py_floordiv(this.hover_distance, 2);
        const lines = [String(this.hover_distance) + " units, about " + String(meters) + " m for cannon rows"];
        const colors = [ACCENT];
        for (let i = 0; i < this.plotted.length; i++) {
            const name = this.plotted[i];
            const row = this.by_name[name];
            const value = row["pen"][RANGE_COLUMNS.indexOf(this.hover_distance)];
            lines.push(name + "  " + String(value) + " mm");
            colors.push(this.color_for(name));
        }
        let width = 0;
        for (let i = 0; i < lines.length; i++) {
            width = Math.max(width, text_width(this.font_small, lines[i]));
        }
        const box_w = width + 16;
        const box_h = 8 + 16 * lines.length;
        let box_x = x + 10;
        if (box_x + box_w > plot.right) {
            box_x = x - box_w - 10;
        }
        const box_y = plot.top + 8;
        const box = pygame.Rect(box_x, box_y, box_w, box_h);
        pygame.draw.rect(this.screen, WHITE, box);
        pygame.draw.rect(this.screen, LINE, box, 1);
        for (let index = 0; index < lines.length; index++) {
            this.blit(this.font_small, lines[index], [box.x + 8, box.y + 4 + index * 16], colors[index]);
        }
    }

    render_detail(): void {
        const rect = pygame.Rect(MARGIN, DETAIL_Y, SCREEN_W - MARGIN * 2, DETAIL_H);
        pygame.draw.rect(this.screen, PANEL, rect);
        pygame.draw.rect(this.screen, LINE, rect, 1);
        let row = null;
        if (this.focus_name !== null && this.focus_name !== undefined) {
            row = this.by_name[this.focus_name];
        }
        if (row === null || row === undefined) {
            this.blit(this.font, "Select a round.", [rect.x + 12, rect.y + 12], MUTED);
            return;
        }

        const color = this.color_for(row["name"]);
        const name_color = color !== null ? color : INK;
        this.blit(this.font_title, row["name"], [rect.x + 12, rect.y + 8], name_color);

        const stats = [
            format_diameter(row["diameter_value"]) + " mm",
            py_str(row["projectile_material"]),
            py_str(row["case_material"]) + " case",
            py_str(row["grain_weight"]) + " gr",
            py_str(row["velocity"]) + " ft/s",
            "use " + py_str(row["use"]),
            py_str(row["contact_effect"]),
            "shrapnel " + py_str(row["shrapnel_count"]),
            "blast " + py_str(row["explosion_radius"]),
            "filler " + py_str(row["he_filler_grams"]) + " g",
            "frag " + py_str(row["fragment_range"]),
            "id " + py_str(row["id"]),
        ].join("   ");
        this.blit(
            this.font_small,
            fit_text(this.font_small, stats, rect.width - 24),
            [rect.x + 12, rect.y + 34],
            INK,
        );

        let note_y = rect.y + 52;
        const notes = row["notes"] || "";
        const flags = curve_flags(row);
        if (py_bool(notes)) {
            const wrapped = wrap_text(this.font_small, notes, rect.width - 24);
            const shown = wrapped.slice(0, 2);
            for (let i = 0; i < shown.length; i++) {
                this.blit(this.font_small, shown[i], [rect.x + 12, note_y], MUTED);
                note_y += 14;
            }
        }
        if (py_bool(flags)) {
            this.blit(this.font_small, flags.join("   "), [rect.x + 12, note_y], WARN);
        }

        const cell_top = rect.bottom - 58;
        const label_w = 44;
        const cell_w = py_floordiv(rect.width - 24 - label_w, RANGE_COLUMNS.length);
        this.blit(this.font_small, "mm", [rect.x + 12, cell_top + 24], MUTED);
        for (let index = 0; index < RANGE_COLUMNS.length; index++) {
            const distance = RANGE_COLUMNS[index];
            const cell_x = rect.x + 12 + label_w + index * cell_w;
            const header = pygame.Rect(cell_x, cell_top, cell_w - 4, 16);
            this.blit_in(this.font_small, String(distance), header, MUTED, "center");
            const value = row["pen"][index];
            const fill = heat_color(value);
            const value_rect = pygame.Rect(cell_x, cell_top + 18, cell_w - 4, 26);
            pygame.draw.rect(this.screen, fill, value_rect, 0, 3);
            if (this.mode === "curves" && distance === this.hover_distance) {
                pygame.draw.rect(this.screen, ACCENT, value_rect, 2, 3);
            }
            this.blit_in(this.font_value, String(value), value_rect, readable_ink(fill), "center");
        }
    }

    render_help(): void {
        if (py_bool(this.status)) {
            this.blit(this.font_small, this.status, [MARGIN, SCREEN_H - 18], WARN);
            return;
        }
        const help_text = (
            "click: plot one    shift-click or right-click: compare    "
            + "ctrl-p: plot shown    arrows: move    enter: plot    "
            + "esc: clear filter, then clear curves    ctrl-q: quit    "
            + "holds: last column still above 0"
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
                this.plot_box = null;
                this.render_table();
            } else {
                this.render_list();
                this.render_chart();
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
            this.rows[i]["loaded_name"] = this.rows[i]["name"];
        }
        try {
            const source = fs.readFileSync(database_path(), "utf8");
            attach_source_lines(this.rows, source, "projectile_data");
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
            this.baseline[row["loaded_name"] || row["name"]] = clone_row(row, PROJECTILE_FIELDS);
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
            current[row["loaded_name"] || row["name"]] = clone_row(row, PROJECTILE_FIELDS);
        }
        return collect_row_changes("projectile_data", this.baseline, current, PROJECTILE_FIELDS, (row) => row["name"]);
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
            this.by_name[this.rows[i]["name"]] = this.rows[i];
        }
    }

    remap_name(from_name: string, to_name: string): void {
        if (this.focus_name === from_name) {
            this.focus_name = to_name;
        }
        for (let i = 0; i < this.plotted.length; i++) {
            if (this.plotted[i] === from_name) {
                this.plotted[i] = to_name;
            }
        }
    }

    refresh_row(row: any): void {
        const pen = [];
        for (let d = 0; d < RANGE_COLUMNS.length; d++) {
            const distance = RANGE_COLUMNS[d];
            let value = row[String(distance)];
            if (value === null || value === undefined || value === "") {
                value = 0;
            }
            pen.push(Number(value));
            row[String(distance)] = pen[pen.length - 1];
        }
        row["pen"] = pen;
        let last = null;
        for (let index = 0; index < pen.length; index++) {
            if (pen[index] > 0) {
                last = RANGE_COLUMNS[index];
            }
        }
        row["last_positive"] = last;
        row["diameter_value"] = Number(row["diameter"]);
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

    is_string_field(field: string): boolean {
        return field === "name" || field === "projectile_material" || field === "case_material"
            || field === "contact_effect" || field === "use" || field === "notes";
    }

    set_field(name: string, field: string, value: any, silent: boolean = false): boolean {
        const row = this.by_name[name] || this.row_by_loaded(name);
        if (!row) {
            return false;
        }
        if (PROJECTILE_FIELDS.indexOf(field) === -1) {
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
                this.last_error = "a round named " + next + " already exists";
                this.log_activity(this.last_error, "warn");
                return false;
            }
            const previous = row["name"];
            row["name"] = next;
            this.rebuild_by_name();
            this.remap_name(previous, next);
        } else if (this.is_string_field(field)) {
            row[field] = value;
        } else {
            const number = this.parse_number(value);
            if (number === null) {
                this.last_error = field + " must be a number";
                this.log_activity(this.last_error, "warn");
                return false;
            }
            row[field] = number;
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
        const kept_plotted = [];
        for (let i = 0; i < this.plotted.length; i++) {
            const row = this.by_name[this.plotted[i]];
            kept_plotted.push(row ? (row["loaded_name"] || row["name"]) : this.plotted[i]);
        }
        const keys = Object.keys(this.baseline);
        for (let i = 0; i < keys.length; i++) {
            const loaded = keys[i];
            const row = this.row_by_loaded(loaded);
            const was = this.baseline[loaded];
            if (!row || !was) {
                continue;
            }
            for (let f = 0; f < PROJECTILE_FIELDS.length; f++) {
                row[PROJECTILE_FIELDS[f]] = was[PROJECTILE_FIELDS[f]];
            }
            this.refresh_row(row);
        }
        this.rebuild_by_name();
        this.focus_name = kept_focus && this.by_name[kept_focus] ? kept_focus : null;
        this.plotted = [];
        for (let i = 0; i < kept_plotted.length; i++) {
            if (this.by_name[kept_plotted[i]]) {
                this.plotted.push(kept_plotted[i]);
            }
        }
        if (this.focus_name && this.plotted.indexOf(this.focus_name) === -1 && this.by_name[this.focus_name]) {
            this.plotted.push(this.focus_name);
        }
        this.dirty = true;
        this.log_activity("undid all projectile edits");
    }

    commit_saved(): void {
        try {
            const source = fs.readFileSync(database_path(), "utf8");
            attach_source_lines(this.rows, source, "projectile_data");
        } catch (_err) {
            // keep the previous source lines if the file cannot be re-read
        }
        const next_colors: any = {};
        for (let i = 0; i < this.rows.length; i++) {
            const row = this.rows[i];
            const previous = row["loaded_name"] || row["name"];
            if (this.plot_color_index[previous] !== undefined) {
                next_colors[row["name"]] = this.plot_color_index[previous];
            }
            row["loaded_name"] = row["name"];
        }
        this.plot_color_index = next_colors;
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
        return snippet_for_rows(rows, PROJECTILE_FIELDS);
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
            const now = clone_row(row, PROJECTILE_FIELDS);
            const fields: any = {};
            let changed = false;
            for (let f = 0; f < PROJECTILE_FIELDS.length; f++) {
                const field = PROJECTILE_FIELDS[f];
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
        if (this.mode === "table") {
            this.plot_box = null;
            this.render_studio_table(w, h);
            return;
        }
        this.render_studio_chart(w, h);
    }

    render_studio_table(w: number, h: number): void {
        this.blit(this.font_title, "projectile table", [16, 12], [232, 236, 240]);
        const rows = this.filtered_rows();
        let y = 44;
        const visible = rows.slice(this.scroll);
        for (let i = 0; i < visible.length; i++) {
            if (y + 22 > h - 12) {
                break;
            }
            const row = visible[i];
            if (row["name"] === this.focus_name) {
                pygame.draw.rect(this.screen, [52, 72, 96], pygame.Rect(8, y - 2, w - 16, 22));
            }
            const color = this.color_for(row["name"]);
            if (color !== null) {
                pygame.draw.rect(this.screen, color, pygame.Rect(8, y + 2, 6, 14));
            }
            this.blit(this.font_small, fit_text(this.font_small, row["name"], 180), [18, y], [220, 224, 228]);
            this.blit(this.font_small, format_diameter(row["diameter_value"]) + " mm", [210, y], [180, 190, 200]);
            let x = 280;
            for (let p = 0; p < row["pen"].length; p++) {
                const fill = heat_color(row["pen"][p]);
                const cell = pygame.Rect(x, y - 2, 36, 18);
                pygame.draw.rect(this.screen, fill, cell);
                this.blit_in(this.font_small, String(row["pen"][p]), cell, readable_ink(fill), "center");
                x += 38;
                if (x + 36 > w - 8) {
                    break;
                }
            }
            y += 22;
        }
    }

    render_studio_chart(w: number, h: number): void {
        const row = this.focus_name ? this.by_name[this.focus_name] : null;
        this.blit(this.font_title, row ? row["name"] : "projectile data", [16, 12], [232, 236, 240]);
        if (row) {
            const stats = format_diameter(row["diameter_value"]) + " mm    " + py_str(row["use"])
                + "    " + py_str(row["velocity"]) + " ft/s    " + py_str(row["contact_effect"]);
            this.blit(this.font_small, stats, [16, 38], [180, 190, 200]);
        }
        const legend_pair = this.layout_legend(w - 32);
        const legend = legend_pair[0];
        const legend_h = legend_pair[1];
        const legend_top = 58;
        if (this.plotted.length) {
            const hint = "click a legend name to inspect";
            this.blit(
                this.font_small,
                hint,
                [w - 16 - text_width(this.font_small, hint), 16],
                [148, 160, 172],
            );
        }
        for (let i = 0; i < legend.length; i++) {
            const name = legend[i][0];
            const label = legend[i][1];
            const lx = legend[i][2];
            const ly = legend[i][3];
            const chip_w = legend[i][4];
            const color = this.color_for(name);
            const chip = pygame.Rect(16 + lx, legend_top + ly, chip_w, 18);
            if (name === this.focus_name) {
                pygame.draw.rect(this.screen, [52, 72, 96], chip, 0, 3);
            }
            pygame.draw.rect(this.screen, color, pygame.Rect(chip.x, chip.y + 4, 10, 10));
            this.blit(this.font_small, label, [chip.x + 14, chip.y + 2], color);
            this.hot.push([chip, "focus", name]);
        }
        let plot_top = legend_h === 0 ? 64 : legend_top + legend_h + 12;
        const caption_lines = wrap_text(this.font_small, SCALE_NOTE, w - 80);
        const caption_h = 14 * caption_lines.length;
        const plot = pygame.Rect(52, plot_top, w - 52 - 48, h - plot_top - caption_h - 48);
        plot.height = Math.max(plot.height, 80);
        this.plot_box = plot;

        let peak = 0;
        for (let i = 0; i < this.plotted.length; i++) {
            const plotted_row = this.by_name[this.plotted[i]];
            if (!plotted_row || !plotted_row["pen"]) {
                continue;
            }
            const pen = plotted_row["pen"];
            for (let p = 0; p < pen.length; p++) {
                if (pen[p] > peak) {
                    peak = pen[p];
                }
            }
        }
        if (!this.plotted.length) {
            peak = 200;
        }
        const y_max = axis_max(peak);
        this.y_max = y_max;
        pygame.draw.rect(this.screen, [18, 22, 26], plot);
        pygame.draw.rect(this.screen, [56, 66, 77], plot, 1);
        const step = y_tick_step(y_max);
        let value = 0;
        while (value <= y_max) {
            const y = this.chart_point(plot, y_max, 0, value)[1];
            pygame.draw.line(this.screen, [42, 50, 58], [plot.left, y], [plot.right, y], 1);
            const label = String(value);
            this.blit(this.font_small, label, [plot.left - 8 - text_width(this.font_small, label), y - 7], [148, 160, 172]);
            value += step;
        }
        for (let i = 0; i < RANGE_COLUMNS.length; i++) {
            const distance = RANGE_COLUMNS[i];
            const x = this.chart_point(plot, y_max, distance, 0)[0];
            pygame.draw.line(this.screen, [42, 50, 58], [x, plot.top], [x, plot.bottom], 1);
            if (distance % 1000 === 0) {
                const label = String(distance);
                this.blit(this.font_small, label, [x - py_floordiv(text_width(this.font_small, label), 2), plot.bottom + 4], [148, 160, 172]);
            }
        }
        if (this.armor_guides) {
            for (let i = 0; i < ARMOR_GUIDES.length; i++) {
                const thickness = ARMOR_GUIDES[i];
                if (thickness >= y_max) {
                    continue;
                }
                const y = this.chart_point(plot, y_max, 0, thickness)[1];
                draw_dashed_hline(this.screen, [186, 150, 132], plot.left, plot.right, y);
            }
        }
        if (!this.plotted.length) {
            this.blit(this.font, "Click rounds in the list to plot them. Click again to remove.", [plot.x + 16, plot.centery - 8], [148, 160, 172]);
        } else {
            for (let n = 0; n < this.plotted.length; n++) {
                const name = this.plotted[n];
                const plotted_row = this.by_name[name];
                if (!plotted_row || !plotted_row["pen"]) {
                    continue;
                }
                const end = series_end(plotted_row["pen"]);
                const points = [];
                for (let index = 0; index < end + 1; index++) {
                    points.push(this.chart_point(plot, y_max, RANGE_COLUMNS[index], plotted_row["pen"][index]));
                }
                const width = name === this.focus_name ? 3 : 2;
                if (points.length >= 2) {
                    pygame.draw.lines(this.screen, this.color_for(name), false, points, width);
                }
                for (let p = 0; p < points.length; p++) {
                    pygame.draw.circle(this.screen, this.color_for(name), points[p], 3);
                }
            }
        }
        for (let index = 0; index < caption_lines.length; index++) {
            this.blit(this.font_small, caption_lines[index], [plot.x, plot.bottom + 28 + index * 14], [148, 160, 172]);
        }
        this.render_hover(plot, y_max);
        if (this.last_error) {
            this.blit(this.font_small, "error on screen — see the log", [16, h - 18], [232, 84, 84]);
        }
    }
}

export function print_usage(): void {
    console.log("Usage: node ts_build/code/tools/projectile_data_tool.js");
    console.log("  http://127.0.0.1:8080/play.html?tool=projectile_data_tool");
    console.log("Opens a chart and table of projectile_data penetration columns.");
}

export function run_check(tool: ProjectileReview, folder: string): void {
    // draw a few views to png files without opening a window
    tool.plot_only("PzGr39_75_L48");
    tool.plot_toggle("PzGr40_75_L48");
    tool.plot_toggle("PzGr39_88_L71");
    tool.plot_toggle("BR-365P");
    tool.plot_toggle("panzerfaust_100_HEAT");
    tool.focus_name = "PzGr39_88_L71";
    tool.hover_distance = 2000;
    tool.render();
    const curves_path = path.join(folder, "projectile_curves.png");
    pygame.image.save(tool.screen, curves_path);

    tool.plotted = [];
    tool.filter_text = "7.92";
    tool.plot_visible();
    tool.hover_distance = null;
    tool.render();
    const small_path = path.join(folder, "projectile_small.png");
    pygame.image.save(tool.screen, small_path);

    tool.mode = "table";
    tool.filter_text = "";
    tool.set_sort("0");
    tool.focus_name = "PzGr39_88_L71";
    tool.render();
    const table_path = path.join(folder, "projectile_table.png");
    pygame.image.save(tool.screen, table_path);
    console.log(curves_path);
    console.log(small_path);
    console.log(table_path);
    console.log("rounds " + String(tool.rows.length));
}

export function main(argv?: string[]): void {
    const args = argv === undefined ? process.argv.slice(2) : argv;
    let check = false;
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === "--check") {
            check = true;
        } else if (arg === "-h" || arg === "--help") {
            print_usage();
            return;
        } else {
            print_usage();
            return;
        }
    }

    const rows = load_projectiles();
    const tool = new ProjectileReview(rows, !check);
    const wanted = url_object_name();
    if (wanted && tool.by_name[wanted]) {
        tool.plot_only(wanted);
    }
    if (check) {
        const folder = process.env.PROJECTILE_TOOL_OUT === undefined ? "/tmp" : process.env.PROJECTILE_TOOL_OUT;
        run_check(tool, folder);
        return;
    }

    if (is_browser()) {
        tool.studio = true;
        import("./projectile_data_studio.js").then((studio) => {
            studio.mount_projectile_studio(tool);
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
