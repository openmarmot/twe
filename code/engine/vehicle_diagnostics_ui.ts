/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : pure formatting, grouping, layout, and hit-arrow label math
 * for the vehicle diagnostics overlay. Drawing stays in the pygame layer.
 */

export const THEME = {
    bg: [24, 28, 32],
    card: [34, 40, 47],
    card_alt: [28, 34, 40],
    border: [56, 66, 77],
    header: [20, 24, 28],
    text: [232, 236, 240],
    label: [148, 160, 172],
    muted: [112, 124, 136],
    green: [86, 196, 122],
    amber: [230, 176, 72],
    red: [232, 84, 84],
    pill_bg: [18, 22, 26],
    tab_active: [52, 92, 128],
    grid: [42, 50, 58],
    bar_track: [42, 50, 58],
    row_alt: [30, 36, 42],
};

export const HIT_ARROW_LENGTH = 20;
export const HIT_LABEL_GAP = 8;
export const HIT_LABEL_PAD = 4;
export const HIT_ARROW_GREEN = [0, 255, 13];
export const HIT_ARROW_ORANGE = [255, 120, 0];

const ARMOR_SIDES = ["front", "rear", "left", "right", "top", "bottom"];

export function format_fixed(value: any, digits: number): string {
    const n = Number(value);
    if (!Number.isFinite(n)) {
        return "0";
    }
    return n.toFixed(digits);
}

export function format_fuel_liters(volume: any): string {
    return format_fixed(volume, 1) + " L";
}

export function format_fuel_readout(current: any, capacity: any = null): string {
    if (capacity === null || capacity === undefined || !(Number(capacity) > 0)) {
        return format_fuel_liters(current);
    }
    return format_fixed(current, 1) + " / " + format_fixed(capacity, 1) + " L";
}

export function format_armor(armor: any): string {
    if (!Array.isArray(armor) || armor.length < 1) {
        return "—";
    }
    const thickness = Number(armor[0]) || 0;
    const slope = Number(armor[1]) || 0;
    const spaced = Number(armor[2]) || 0;
    let text = format_armor_number(thickness) + " mm";
    if (slope > 0) {
        text += " @ " + format_armor_number(slope) + "°";
    }
    if (spaced > 0) {
        text += " +" + format_armor_number(spaced) + " spaced";
    }
    return text;
}

export function format_armor_callout(text: any): string {
    const raw = text == null ? "" : String(text);
    const match = raw.match(/-?[\d.]+/);
    if (match == null) {
        return raw;
    }
    return match[0] + " mm";
}

function format_armor_number(value: number): string {
    if (Math.abs(value - Math.round(value)) < 0.05) {
        return String(Math.round(value));
    }
    return format_fixed(value, 1);
}

export function armor_table_rows(armor_map: any): { side: string, text: string }[] {
    const rows: { side: string, text: string }[] = [];
    if (armor_map == null || typeof armor_map !== "object") {
        return rows;
    }
    const seen: Record<string, boolean> = {};
    for (const side of ARMOR_SIDES) {
        if (Object.prototype.hasOwnProperty.call(armor_map, side)) {
            rows.push({
                side: side.charAt(0).toUpperCase() + side.slice(1),
                text: format_armor(armor_map[side]),
            });
            seen[side] = true;
        }
    }
    for (const side of Object.keys(armor_map)) {
        if (seen[side]) {
            continue;
        }
        rows.push({
            side: String(side),
            text: format_armor(armor_map[side]),
        });
    }
    return rows;
}

export function format_projectile_diameter(diameter: any): string {
    const n = Number(diameter);
    if (!Number.isFinite(n) || n <= 0) {
        return "";
    }
    if (Math.abs(n - Math.round(n)) < 0.05) {
        return String(Math.round(n)) + "mm";
    }
    const one = Math.round(n * 10) / 10;
    if (Math.abs(one - Math.round(one)) < 0.05) {
        return String(Math.round(one)) + "mm";
    }
    return one.toFixed(1) + "mm";
}

export function projectile_diameter_label(projectile_name: any, projectile_table: any): string {
    if (projectile_name == null || projectile_table == null) {
        return "";
    }
    const row = projectile_table[String(projectile_name)];
    if (row == null) {
        return "";
    }
    return format_projectile_diameter(row["diameter"]);
}

export function heading_from_rotation(rotation: any): number[] {
    const radians = (Number(rotation) || 0) * Math.PI / 180;
    const x = -Math.sin(radians);
    const y = -Math.cos(radians);
    return [x === 0 ? 0 : x, y === 0 ? 0 : y];
}

export function hit_arrow_tail_label_position(
    hit_xy: any,
    rotation_angle: any,
    arrow_length: any = HIT_ARROW_LENGTH,
    gap: any = HIT_LABEL_GAP
): number[] {
    const heading = heading_from_rotation(rotation_angle);
    const outward = (Number(arrow_length) || 0) + (Number(gap) || 0);
    const x = Array.isArray(hit_xy) ? Number(hit_xy[0]) || 0 : 0;
    const y = Array.isArray(hit_xy) ? Number(hit_xy[1]) || 0 : 0;
    // The arrow tip sits on the hit. The tail, and the caliber label, lie
    // outward along the incoming path, opposite the heading.
    return [
        x - heading[0] * outward,
        y - heading[1] * outward,
    ];
}

export function label_display_text(label: any): string {
    const text = label && label.text ? String(label.text) : "";
    const count = label && label.count ? Number(label.count) : 1;
    if (count > 1) {
        return text + " ×" + String(count);
    }
    return text;
}

export function label_boxes_overlap(a: any, b: any, pad: number = 0): boolean {
    const gap = Number(pad) || 0;
    const aw = (a && a.w) || 0;
    const ah = (a && a.h) || 0;
    const bw = (b && b.w) || 0;
    const bh = (b && b.h) || 0;
    return !(
        a.x + aw / 2 + gap <= b.x - bw / 2
        || a.x - aw / 2 - gap >= b.x + bw / 2
        || a.y + ah / 2 + gap <= b.y - bh / 2
        || a.y - ah / 2 - gap >= b.y + bh / 2
    );
}

export function resolve_diameter_labels(labels: any[], options: any = {}): any[] {
    const opts = typeof options === "number" ? { pad: options } : (options || {});
    const pad = opts.pad == null ? HIT_LABEL_PAD : Number(opts.pad) || 0;
    const bounds = opts.bounds || null;
    const measure = typeof opts.measure === "function" ? opts.measure : null;
    const source = Array.isArray(labels) ? labels : [];
    const collapsed: any[] = [];

    for (const label of source) {
        if (label == null || !label.text) {
            continue;
        }
        const incoming = {
            text: String(label.text),
            x: Number(label.x) || 0,
            y: Number(label.y) || 0,
            w: Number(label.w) || 0,
            h: Number(label.h) || 0,
            count: 1,
            penetrated: !!label.penetrated,
        };
        let merged = false;
        if (!incoming.penetrated) {
            for (const kept of collapsed) {
                if (kept.penetrated || kept.text !== incoming.text) {
                    continue;
                }
                if (label_boxes_overlap(kept, incoming, pad)) {
                    const total = (kept.count || 1) + 1;
                    kept.x = ((kept.x * (kept.count || 1)) + incoming.x) / total;
                    kept.y = ((kept.y * (kept.count || 1)) + incoming.y) / total;
                    kept.count = total;
                    apply_label_measure(kept, measure);
                    merged = true;
                    break;
                }
            }
        }
        if (!merged) {
            apply_label_measure(incoming, measure);
            collapsed.push(incoming);
        }
    }

    relax_label_overlaps(collapsed, pad, bounds);
    collapsed.sort((a, b) => Number(!!a.penetrated) - Number(!!b.penetrated));
    return collapsed;
}

function apply_label_measure(label: any, measure: any) {
    label.display = label_display_text(label);
    if (measure == null) {
        return;
    }
    const size = measure(label.display);
    if (size && typeof size === "object") {
        label.w = Number(size.w != null ? size.w : size.width) || label.w;
        label.h = Number(size.h != null ? size.h : size.height) || label.h;
    }
}

function relax_label_overlaps(labels: any[], pad: number, bounds: any) {
    for (const label of labels) {
        clamp_label(label, bounds);
    }
    for (let iter = 0; iter < 48; iter++) {
        let moved = false;
        for (let i = 0; i < labels.length; i++) {
            for (let j = i + 1; j < labels.length; j++) {
                const a = labels[i];
                const b = labels[j];
                if (!label_boxes_overlap(a, b, pad)) {
                    continue;
                }
                separate_labels(a, b, pad, bounds);
                moved = true;
            }
        }
        if (!moved) {
            break;
        }
    }
    for (const label of labels) {
        clamp_label(label, bounds);
    }
}

function separate_labels(a: any, b: any, pad: number, bounds: any) {
    const overlap_x = ((a.w || 0) + (b.w || 0)) / 2 + pad - Math.abs(a.x - b.x);
    const overlap_y = ((a.h || 0) + (b.h || 0)) / 2 + pad - Math.abs(a.y - b.y);
    const push_x = Math.max(1, overlap_x / 2 + 0.5);
    const push_y = Math.max(1, overlap_y / 2 + 0.5);
    // Prefer a horizontal split so clustered front-hull labels fan outward.
    const horizontal = overlap_x <= overlap_y + 6;
    const move_a = a.penetrated && !b.penetrated ? 0.15 : (!a.penetrated && b.penetrated ? 0.85 : 0.5);
    const move_b = 1 - move_a;
    if (horizontal) {
        const dir = a.x === b.x ? (a.penetrated ? -1 : 1) : (a.x < b.x ? -1 : 1);
        a.x += dir * push_x * move_a * 2;
        b.x -= dir * push_x * move_b * 2;
    } else {
        const dir = a.y === b.y ? -1 : (a.y < b.y ? -1 : 1);
        a.y += dir * push_y * move_a * 2;
        b.y -= dir * push_y * move_b * 2;
    }
    clamp_label(a, bounds);
    clamp_label(b, bounds);
    if (label_boxes_overlap(a, b, pad)) {
        // If the card edge blocked the preferred axis, try the other one.
        if (horizontal) {
            a.y -= push_y;
            b.y += push_y;
        } else {
            a.x -= push_x;
            b.x += push_x;
        }
        clamp_label(a, bounds);
        clamp_label(b, bounds);
    }
}

function clamp_label(label: any, bounds: any) {
    if (bounds == null) {
        return;
    }
    const half_w = ((label.w || 0) / 2) + 2;
    const half_h = ((label.h || 0) / 2) + 2;
    const min_x = bounds.x + half_w;
    const max_x = bounds.x + bounds.w - half_w;
    const min_y = bounds.y + half_h;
    const max_y = bounds.y + bounds.h - half_h;
    if (label.x < min_x) {
        label.x = min_x;
    }
    if (label.x > max_x) {
        label.x = max_x;
    }
    if (label.y < min_y) {
        label.y = min_y;
    }
    if (label.y > max_y) {
        label.y = max_y;
    }
}

export function wrap_text(text: any, max_width: number, measure: (value: string) => number): string[] {
    const raw = text == null ? "" : String(text);
    if (raw === "") {
        return [""];
    }
    const width = Math.max(8, Number(max_width) || 8);
    const measure_fn = typeof measure === "function" ? measure : ((value: string) => value.length * 7);
    const paragraphs = raw.split(/\n/);
    const lines: string[] = [];
    for (const paragraph of paragraphs) {
        const words = paragraph.split(/\s+/).filter((word) => word.length > 0);
        if (words.length === 0) {
            lines.push("");
            continue;
        }
        let current = "";
        for (const word of words) {
            const pieces = break_long_word(word, width, measure_fn);
            for (const piece of pieces) {
                const candidate = current === "" ? piece : current + " " + piece;
                if (measure_fn(candidate) <= width) {
                    current = candidate;
                } else {
                    if (current !== "") {
                        lines.push(current);
                    }
                    current = piece;
                }
            }
        }
        if (current !== "") {
            lines.push(current);
        }
    }
    return lines.length > 0 ? lines : [""];
}

function break_long_word(word: string, max_width: number, measure: (value: string) => number): string[] {
    if (measure(word) <= max_width) {
        return [word];
    }
    const pieces: string[] = [];
    let current = "";
    for (const ch of word) {
        const candidate = current + ch;
        if (current !== "" && measure(candidate) > max_width) {
            pieces.push(current);
            current = ch;
        } else {
            current = candidate;
        }
    }
    if (current !== "") {
        pieces.push(current);
    }
    return pieces;
}

export function is_empty_result(result: any): boolean {
    if (result == null) {
        return true;
    }
    return String(result).trim() === "";
}

export function short_compartment(name: any): string {
    const text = name == null ? "" : String(name);
    if (text.indexOf("Turret") === 0 || text.indexOf("Turret ") >= 0) {
        return "Turret";
    }
    if (text === "Passenger Compartment") {
        return "Passenger";
    }
    if (text === "Vehicle Body") {
        return "Body";
    }
    return text;
}

export function format_hit_zone(hit: any): string {
    const side = hit && hit.hit_side ? String(hit.hit_side) : "";
    const side_label = side ? side.charAt(0).toUpperCase() + side.slice(1) : "";
    const compartment = short_compartment(hit ? hit.hit_compartment : "");
    if (side_label && compartment) {
        return side_label + " · " + compartment;
    }
    return side_label || compartment || "—";
}

export function format_pen_armor(hit: any): string {
    const pen = Number(hit && hit.penetration_value);
    const armor = Number(hit && hit.armor_value);
    const pen_text = Number.isFinite(pen) ? format_fixed(pen, 1) : "—";
    const armor_text = Number.isFinite(armor) ? format_fixed(armor, 1) : "—";
    return pen_text + " / " + armor_text;
}

export function format_distance(distance: any): string {
    const n = Number(distance);
    if (!Number.isFinite(n)) {
        return "—";
    }
    if (Math.abs(n - Math.round(n)) < 0.05) {
        return String(Math.round(n));
    }
    return format_fixed(n, 1);
}

function can_collapse_hit(hit: any): boolean {
    return hit != null && !hit.penetrated && is_empty_result(hit.result);
}

function same_collapse_key(a: any, b: any): boolean {
    return (
        String(a.projectile_name || "") === String(b.projectile_name || "")
        && String(a.hit_side || "") === String(b.hit_side || "")
        && String(a.hit_compartment || "") === String(b.hit_compartment || "")
    );
}

export function collapse_hit_rows(hits: any[], newest_first: boolean = true): any[] {
    const source = Array.isArray(hits) ? hits.slice() : [];
    if (newest_first) {
        source.reverse();
    }
    const rows: any[] = [];
    let i = 0;
    while (i < source.length) {
        const hit = source[i];
        if (!can_collapse_hit(hit)) {
            rows.push(make_hit_row([hit]));
            i += 1;
            continue;
        }
        const group = [hit];
        let j = i + 1;
        while (j < source.length && can_collapse_hit(source[j]) && same_collapse_key(hit, source[j])) {
            group.push(source[j]);
            j += 1;
        }
        rows.push(make_hit_row(group));
        i = j;
    }
    return rows;
}

function make_hit_row(group: any[]): any {
    const first = group[0] || {};
    const count = group.length;
    let distance_label = format_distance(first.distance);
    if (count > 1) {
        let sum = 0;
        let seen = 0;
        for (const hit of group) {
            const n = Number(hit.distance);
            if (Number.isFinite(n)) {
                sum += n;
                seen += 1;
            }
        }
        const avg = seen > 0 ? sum / seen : 0;
        distance_label = "~" + format_distance(avg);
    }
    return {
        penetrated: !!first.penetrated,
        count: count,
        distance_label: distance_label,
        projectile: first.projectile_name ? String(first.projectile_name) : "—",
        pen_armor: format_pen_armor(first),
        zone: format_hit_zone(first),
        result: is_empty_result(first.result) ? "" : String(first.result),
        hits: group,
    };
}

export function filter_hit_rows(rows: any[], penetrations_only: boolean): any[] {
    const source = Array.isArray(rows) ? rows : [];
    if (!penetrations_only) {
        return source.slice();
    }
    return source.filter((row) => row && row.penetrated);
}

export function summarize_hits(hits: any[]): { total: number, penetrations: number, non_pen: number } {
    const source = Array.isArray(hits) ? hits : [];
    let penetrations = 0;
    for (const hit of source) {
        if (hit && hit.penetrated) {
            penetrations += 1;
        }
    }
    return {
        total: source.length,
        penetrations: penetrations,
        non_pen: source.length - penetrations,
    };
}

export function clamp_scroll(scroll: any, content_height: any, viewport_height: any): number {
    const view = Math.max(0, Number(viewport_height) || 0);
    const content = Math.max(0, Number(content_height) || 0);
    const max_scroll = Math.max(0, content - view);
    let value = Number(scroll) || 0;
    if (value < 0) {
        value = 0;
    }
    if (value > max_scroll) {
        value = max_scroll;
    }
    return value;
}

export function visible_index_range(
    row_tops: number[],
    row_heights: number[],
    scroll: number,
    viewport_height: number
): { start: number, end: number } {
    const count = Math.min(row_tops.length, row_heights.length);
    if (count === 0) {
        return { start: 0, end: 0 };
    }
    const top = clamp_scroll(scroll, last_content_bottom(row_tops, row_heights), viewport_height);
    const bottom = top + Math.max(0, viewport_height);
    let start = -1;
    let end = 0;
    for (let i = 0; i < count; i++) {
        const row_top = row_tops[i];
        const row_bottom = row_top + row_heights[i];
        if (row_bottom <= top || row_top >= bottom) {
            continue;
        }
        if (start < 0) {
            start = i;
        }
        end = i + 1;
    }
    if (start < 0) {
        return { start: 0, end: 0 };
    }
    return { start: start + 1, end: end };
}

function last_content_bottom(row_tops: number[], row_heights: number[]): number {
    if (row_tops.length === 0) {
        return 0;
    }
    const last = row_tops.length - 1;
    return row_tops[last] + row_heights[last];
}

export function layout_diagnostics(width: any, height: any): any {
    const w = Math.max(640, Number(width) || 1280);
    const h = Math.max(480, Number(height) || 720);
    const margin = 12;
    const gap = 8;
    const header_h = 62;
    const hit_h = Math.max(196, Math.min(340, Math.round(h * 0.34)));
    const left_w = Math.max(280, Math.min(360, Math.round(w * 0.26)));
    const right_w = Math.max(196, Math.min(280, Math.round(w * 0.18)));
    const header = { x: 0, y: 0, w: w, h: header_h };
    const hit_log = {
        x: margin,
        y: h - margin - hit_h,
        w: w - margin * 2,
        h: hit_h,
    };
    const body_top = header_h + gap;
    const body_bottom = hit_log.y - gap;
    const body_h = Math.max(160, body_bottom - body_top);
    const left = { x: margin, y: body_top, w: left_w, h: body_h };
    const summary = {
        x: w - margin - right_w,
        y: body_top,
        w: right_w,
        h: body_h,
    };
    const diagram = {
        x: left.x + left.w + gap,
        y: body_top,
        w: Math.max(200, summary.x - gap - (left.x + left.w + gap)),
        h: body_h,
    };
    const content = {
        x: margin,
        y: body_top,
        w: w - margin * 2,
        h: h - margin - body_top,
    };
    return {
        width: w,
        height: h,
        margin: margin,
        gap: gap,
        header: header,
        left: left,
        diagram: diagram,
        summary: summary,
        hit_log: hit_log,
        content: content,
        diagram_center: [
            diagram.x + Math.round(diagram.w / 2),
            diagram.y + Math.round(diagram.h / 2) - 8,
        ],
    };
}

export function vehicle_faction_label(vehicle: any): string {
    const identity = vehicle && vehicle.world_builder_identity
        ? String(vehicle.world_builder_identity)
        : "";
    if (identity.indexOf("german_") === 0) {
        return "GERMAN";
    }
    if (identity.indexOf("soviet_") === 0) {
        return "SOVIET";
    }
    if (identity.indexOf("american_") === 0) {
        return "AMERICAN";
    }
    if (identity.indexOf("british_") === 0) {
        return "BRITISH";
    }
    if (identity.indexOf("civilian_") === 0) {
        return "CIVILIAN";
    }
    const crew = vehicle && vehicle.ai ? vehicle.ai.vehicle_crew : null;
    if (Array.isArray(crew)) {
        for (const role of crew) {
            if (role && role.role_occupied && role.human && role.human.ai && role.human.ai.squad) {
                const faction = role.human.ai.squad.faction;
                if (faction) {
                    return String(faction).toUpperCase();
                }
            }
        }
    }
    return "";
}

export function fuel_fill_ratio(current: any, capacity: any): number {
    const cap = Number(capacity);
    const cur = Number(current);
    if (!Number.isFinite(cap) || cap <= 0 || !Number.isFinite(cur)) {
        return 0;
    }
    if (cur <= 0) {
        return 0;
    }
    if (cur >= cap) {
        return 1;
    }
    return cur / cap;
}

export function format_signed_degrees(value: any): string {
    const n = Number(value);
    if (!Number.isFinite(n)) {
        return "0°";
    }
    const rounded = Math.abs(n - Math.round(n)) < 0.05 ? Math.round(n) : Number(n.toFixed(1));
    if (rounded > 0) {
        return "+" + String(rounded) + "°";
    }
    return String(rounded) + "°";
}

export function format_traverse_arc(rotation_range: any): string {
    if (!Array.isArray(rotation_range) || rotation_range.length < 2) {
        return "—";
    }
    const min_a = Number(rotation_range[0]);
    const max_a = Number(rotation_range[1]);
    if (!Number.isFinite(min_a) || !Number.isFinite(max_a)) {
        return "—";
    }
    if (min_a <= -360 && max_a >= 360) {
        return "360°";
    }
    return format_signed_degrees(min_a) + ".." + format_signed_degrees(max_a);
}

export function format_traverse_speed(speed: any): string {
    const n = Number(speed);
    if (!Number.isFinite(n) || n <= 0) {
        return "—";
    }
    const rounded = Math.abs(n - Math.round(n)) < 0.05 ? Math.round(n) : Number(n.toFixed(1));
    return String(rounded) + "°/s";
}

export function format_traverse_summary(rotation_range: any, speed: any, rotation: any = null): string {
    const parts = [format_traverse_arc(rotation_range), format_traverse_speed(speed)];
    if (rotation !== null && rotation !== undefined && Number.isFinite(Number(rotation))) {
        parts.push(format_signed_degrees(rotation));
    }
    return parts.join("  ·  ");
}

export function turret_status(card: any): { label: string, tone: string } {
    if (card && card.jammed) {
        return { label: "JAMMED", tone: "red" };
    }
    const weapons = card && Array.isArray(card.weapons) ? card.weapons : [];
    for (const weapon of weapons) {
        if (weapon && weapon.damaged) {
            return { label: "DAMAGED", tone: "red" };
        }
    }
    for (const weapon of weapons) {
        if (weapon && weapon.jammed) {
            return { label: "JAMMED", tone: "amber" };
        }
    }
    if (card && card.damaged) {
        return { label: "DAMAGED", tone: "red" };
    }
    return { label: "OPERATIONAL", tone: "green" };
}

export function weapon_ready_label(weapon: any): string {
    if (weapon == null) {
        return "—";
    }
    if (weapon.damaged) {
        return "Damaged";
    }
    if (weapon.jammed) {
        return "Jammed";
    }
    const loaded = Number(weapon.ammo_gun);
    if (Number.isFinite(loaded) && loaded <= 0) {
        return "Empty";
    }
    return "Ready";
}

export function turret_hit_compartment(turret_name: any): string {
    const name = turret_name == null ? "" : String(turret_name);
    return "Turret " + name;
}

export function turret_hits_for(hits: any[], turret_name: any): any[] {
    const source = Array.isArray(hits) ? hits : [];
    const compartment = turret_hit_compartment(turret_name);
    const rows = [];
    for (const hit of source) {
        if (hit && String(hit.hit_compartment || "") === compartment) {
            rows.push(hit);
        }
    }
    return rows;
}

export function boxes_overlap(a: any, b: any, pad: number = 0): boolean {
    if (a == null || b == null) {
        return false;
    }
    const gap = Number(pad) || 0;
    return !(
        a.x + a.w + gap <= b.x
        || b.x + b.w + gap <= a.x
        || a.y + a.h + gap <= b.y
        || b.y + b.h + gap <= a.y
    );
}

export function box_inside(inner: any, outer: any, pad: number = 0): boolean {
    if (inner == null || outer == null) {
        return false;
    }
    const gap = Number(pad) || 0;
    return (
        inner.x >= outer.x + gap
        && inner.y >= outer.y + gap
        && inner.x + inner.w <= outer.x + outer.w - gap
        && inner.y + inner.h <= outer.y + outer.h - gap
    );
}

function inset_box(box: any, pad: number): any {
    return {
        x: box.x + pad,
        y: box.y + pad,
        w: Math.max(0, box.w - pad * 2),
        h: Math.max(0, box.h - pad * 2),
    };
}

export function layout_turret_card(card: any): any {
    const box = card || { x: 0, y: 0, w: 320, h: 360 };
    const pad = 8;
    const header_h = 30;
    const gap = 6;
    let hits_h = Math.max(80, Math.min(148, Math.round(box.h * 0.24)));
    const header = {
        x: box.x + pad,
        y: box.y + 6,
        w: Math.max(40, box.w - pad * 2),
        h: header_h,
    };
    const body_top = header.y + header.h + gap;
    const reserved = (box.y + box.h - pad) - body_top - gap;
    if (hits_h > reserved - 96) {
        hits_h = Math.max(72, reserved - 96);
    }
    const hits = {
        x: box.x + pad,
        y: box.y + box.h - pad - hits_h,
        w: Math.max(40, box.w - pad * 2),
        h: hits_h,
    };
    const body_h = Math.max(72, hits.y - gap - body_top);
    const diagram_w = Math.max(
        112,
        Math.min(Math.round(box.w * (box.w >= 700 ? 0.34 : 0.40)), Math.max(112, box.w - 168))
    );
    const diagram = {
        x: box.x + pad,
        y: body_top,
        w: Math.min(diagram_w, Math.max(80, box.w - pad * 2 - 96)),
        h: body_h,
    };
    const info = {
        x: diagram.x + diagram.w + 8,
        y: body_top,
        w: Math.max(72, box.x + box.w - pad - (diagram.x + diagram.w + 8)),
        h: body_h,
    };
    let armor_h = Math.max(56, Math.min(118, Math.round(info.h * 0.34)));
    let crew_h = Math.max(40, Math.min(78, Math.round(info.h * 0.22)));
    let weapons_h = info.h - armor_h - crew_h - gap * 2;
    if (weapons_h < 52) {
        const deficit = 52 - weapons_h;
        const armor_cut = Math.min(deficit, Math.max(0, armor_h - 48));
        armor_h -= armor_cut;
        crew_h -= Math.min(deficit - armor_cut, Math.max(0, crew_h - 36));
        weapons_h = Math.max(40, info.h - armor_h - crew_h - gap * 2);
    }
    const armor = { x: info.x, y: info.y, w: info.w, h: armor_h };
    const weapons = { x: info.x, y: armor.y + armor.h + gap, w: info.w, h: weapons_h };
    const crew = {
        x: info.x,
        y: weapons.y + weapons.h + gap,
        w: info.w,
        h: Math.max(32, info.y + info.h - (weapons.y + weapons.h + gap)),
    };
    if (crew.y + crew.h > info.y + info.h) {
        crew.h = Math.max(24, info.y + info.h - crew.y);
    }
    return {
        header: header,
        diagram: diagram,
        info: info,
        armor: armor,
        weapons: weapons,
        crew: crew,
        hits: hits,
        sprite_center: [
            diagram.x + Math.round(diagram.w / 2),
            diagram.y + Math.round(diagram.h / 2),
        ],
    };
}

export function layout_turrets_tab(width: any, height: any, turret_count: any): any {
    const base = layout_diagnostics(width, height);
    const count = Math.max(0, Math.floor(Number(turret_count) || 0));
    const viewport = {
        x: base.content.x,
        y: base.content.y,
        w: base.content.w,
        h: base.content.h,
    };
    const gap = 8;
    const columns = viewport.w >= 980 && count !== 1 ? 2 : 1;
    const card_w = Math.max(
        240,
        Math.floor((viewport.w - gap * Math.max(0, columns - 1)) / Math.max(1, columns))
    );
    const rows = count === 0 ? 0 : Math.ceil(count / columns);
    const min_card_h = viewport.h >= 560 ? 500 : 392;
    let card_h = min_card_h;
    if (rows <= 1) {
        card_h = viewport.h;
    } else if (rows * min_card_h + Math.max(0, rows - 1) * gap <= viewport.h) {
        card_h = Math.floor((viewport.h - gap * Math.max(0, rows - 1)) / rows);
    }
    const cards = [];
    for (let i = 0; i < count; i++) {
        const col = i % columns;
        const row = Math.floor(i / columns);
        const card = {
            index: i,
            x: viewport.x + col * (card_w + gap),
            y: viewport.y + row * (card_h + gap),
            w: card_w,
            h: card_h,
        };
        cards.push({
            ...card,
            ...layout_turret_card(card),
        });
    }
    const content_height = rows === 0
        ? 0
        : rows * card_h + Math.max(0, rows - 1) * gap;
    return {
        ...base,
        viewport: viewport,
        columns: columns,
        card_w: card_w,
        card_h: card_h,
        gap: gap,
        cards: cards,
        content_height: content_height,
        scrollable: content_height > viewport.h,
    };
}

export function default_text_width(text: any): number {
    return String(text == null ? "" : text).length * 7;
}

export function opaque_bounds_from_rgba(
    width: any,
    height: any,
    data: any,
    alpha_min: any = 8
): number[] {
    const w = Math.max(0, Math.floor(Number(width) || 0));
    const h = Math.max(0, Math.floor(Number(height) || 0));
    const fallback = [0, 0, Math.max(1, w), Math.max(1, h)];
    if (w <= 0 || h <= 0 || data == null || typeof data.length !== "number") {
        return fallback;
    }
    const min_alpha = Math.max(1, Number(alpha_min) || 8);
    let min_x = w;
    let min_y = h;
    let max_x = -1;
    let max_y = -1;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const alpha = Number(data[(y * w + x) * 4 + 3]);
            if (!Number.isFinite(alpha) || alpha < min_alpha) {
                continue;
            }
            if (x < min_x) {
                min_x = x;
            }
            if (y < min_y) {
                min_y = y;
            }
            if (x > max_x) {
                max_x = x;
            }
            if (y > max_y) {
                max_y = y;
            }
        }
    }
    if (max_x < min_x || max_y < min_y) {
        return fallback;
    }
    return [min_x, min_y, max_x - min_x + 1, max_y - min_y + 1];
}

export function sprite_fit_extent(
    full_size: any,
    bounds: any,
    rotation_deg: any = 0,
    rotation_offset: any = null
): number[] {
    const full_w = Array.isArray(full_size) ? Math.max(1, Number(full_size[0]) || 1) : 1;
    const full_h = Array.isArray(full_size) ? Math.max(1, Number(full_size[1]) || 1) : 1;
    const box = Array.isArray(bounds) && bounds.length >= 4
        ? bounds
        : [0, 0, full_w, full_h];
    const bx = Number(box[0]) || 0;
    const by = Number(box[1]) || 0;
    const bw = Math.max(1, Number(box[2]) || full_w);
    const bh = Math.max(1, Number(box[3]) || full_h);
    const ox = full_w / 2 + (Array.isArray(rotation_offset) ? Number(rotation_offset[0]) || 0 : 0);
    const oy = full_h / 2 + (Array.isArray(rotation_offset) ? Number(rotation_offset[1]) || 0 : 0);
    const radians = (Number(rotation_deg) || 0) * Math.PI / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    const corners = [
        [bx, by],
        [bx + bw, by],
        [bx, by + bh],
        [bx + bw, by + bh],
    ];
    let max_x = 0;
    let max_y = 0;
    for (const corner of corners) {
        const dx = corner[0] - ox;
        const dy = corner[1] - oy;
        const rx = dx * cos - dy * sin;
        const ry = dx * sin + dy * cos;
        max_x = Math.max(max_x, Math.abs(rx));
        max_y = Math.max(max_y, Math.abs(ry));
    }
    return [Math.max(1, max_x * 2), Math.max(1, max_y * 2)];
}

export function sprite_opaque_center_shift(
    full_size: any,
    bounds: any,
    rotation_deg: any = 0,
    rotation_offset: any = null,
    scale: any = 1
): number[] {
    const full_w = Array.isArray(full_size) ? Math.max(1, Number(full_size[0]) || 1) : 1;
    const full_h = Array.isArray(full_size) ? Math.max(1, Number(full_size[1]) || 1) : 1;
    const box = Array.isArray(bounds) && bounds.length >= 4
        ? bounds
        : [0, 0, full_w, full_h];
    const cx = (Number(box[0]) || 0) + Math.max(1, Number(box[2]) || full_w) / 2;
    const cy = (Number(box[1]) || 0) + Math.max(1, Number(box[3]) || full_h) / 2;
    const ox = full_w / 2 + (Array.isArray(rotation_offset) ? Number(rotation_offset[0]) || 0 : 0);
    const oy = full_h / 2 + (Array.isArray(rotation_offset) ? Number(rotation_offset[1]) || 0 : 0);
    const dx = (cx - ox) * (Number(scale) || 1);
    const dy = (cy - oy) * (Number(scale) || 1);
    const radians = -(Number(rotation_deg) || 0) * Math.PI / 180;
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    return [
        dx * cos - dy * sin,
        dx * sin + dy * cos,
    ];
}

export function turret_armor_callouts(diagram: any, armor_rows: any[], options: any = {}): any[] {
    const box = diagram || { x: 0, y: 0, w: 160, h: 160 };
    const rows = Array.isArray(armor_rows) ? armor_rows : [];
    const measure = typeof options.measure === "function" ? options.measure : default_text_width;
    const pad_x = options.pad_x == null ? 8 : Number(options.pad_x) || 8;
    const by_side: Record<string, string> = {};
    for (const row of rows) {
        if (row && row.side) {
            by_side[String(row.side).toLowerCase()] = format_armor_callout(row.text);
        }
    }
    const inner = inset_box(box, 6);
    const label_h = 16;
    const header_h = 18;
    const max_w = Math.max(40, inner.w - 4);
    const make_callout = (side: string, text: string) => {
        const label = side.charAt(0).toUpperCase() + side.slice(1) + "  " + text;
        const width = Math.min(max_w, Math.ceil(measure(label)) + pad_x * 2);
        return {
            side: side,
            text: label,
            w: Math.max(36, width),
            h: label_h,
        };
    };
    const placed: any[] = [];
    const overlaps_placed = (callout: any) => {
        for (const kept of placed) {
            if (boxes_overlap(callout, kept, 2)) {
                return true;
            }
        }
        return false;
    };
    const try_place = (callout: any) => {
        if (!box_inside(callout, box, 2) || overlaps_placed(callout)) {
            return false;
        }
        placed.push(callout);
        return true;
    };
    const order = ["front", "rear", "left", "right", "top"];
    for (const side of order) {
        const text = by_side[side];
        if (!text) {
            continue;
        }
        const callout: any = make_callout(side, text);
        if (side === "front") {
            callout.x = inner.x + Math.round((inner.w - callout.w) / 2);
            callout.y = inner.y + header_h;
        } else if (side === "rear") {
            callout.x = inner.x + Math.round((inner.w - callout.w) / 2);
            callout.y = inner.y + inner.h - callout.h;
        } else if (side === "left") {
            callout.x = inner.x;
            callout.y = inner.y + inner.h - callout.h;
        } else if (side === "right") {
            callout.x = inner.x + inner.w - callout.w;
            callout.y = inner.y + inner.h - callout.h;
        } else {
            callout.x = inner.x + inner.w - callout.w;
            callout.y = inner.y;
        }
        if (try_place(callout)) {
            continue;
        }
        const step = label_h + 4;
        for (let n = 1; n <= 5; n++) {
            const up = { ...callout, y: callout.y - step * n };
            if (try_place(up)) {
                break;
            }
            const down = { ...callout, y: callout.y + step * n };
            if (try_place(down)) {
                break;
            }
        }
        if (!placed.some((item) => item.side === side) && box_inside(callout, box, 2)) {
            placed.push(callout);
        }
    }
    return placed;
}

export function diagram_sprite_area(diagram: any, callouts: any[]): any {
    const box = diagram || { x: 0, y: 0, w: 160, h: 160 };
    let top = 24;
    let bottom = 8;
    let left = 8;
    let right = 8;
    for (const callout of Array.isArray(callouts) ? callouts : []) {
        if (callout == null) {
            continue;
        }
        if (callout.y + callout.h <= box.y + box.h * 0.45) {
            top = Math.max(top, (callout.y + callout.h) - box.y + 6);
        }
        if (callout.y >= box.y + box.h * 0.55) {
            bottom = Math.max(bottom, box.y + box.h - callout.y + 6);
        }
    }
    return {
        x: box.x + left,
        y: box.y + top,
        w: Math.max(24, box.w - left - right),
        h: Math.max(24, box.h - top - bottom),
    };
}

export function fit_sprite_scale(
    sprite_size: any,
    diagram: any,
    pad: any = 56,
    max_scale: any = null
): number {
    const w = Array.isArray(sprite_size) ? Number(sprite_size[0]) || 1 : 1;
    const h = Array.isArray(sprite_size) ? Number(sprite_size[1]) || 1 : 1;
    const box = diagram || { w: 160, h: 160 };
    const inset = Math.max(8, Number(pad) || 0);
    const sx = Math.max(8, box.w - inset) / Math.max(1, w);
    const sy = Math.max(8, box.h - inset) / Math.max(1, h);
    const small = Math.max(w, h) <= 40;
    const cap = max_scale == null ? (small ? 5 : 2.4) : Number(max_scale) || 2.4;
    return Math.max(0.35, Math.min(sx, sy, cap));
}

export function format_crew_role(role: any): string {
    const text = role == null ? "" : String(role).trim();
    if (text === "") {
        return "crew";
    }
    return text.replace(/_/g, " ");
}

export function compact_crew_action(action: any): string {
    const text = action == null ? "" : String(action).trim();
    if (text === "" || text === "—") {
        return "—";
    }
    const lower = text.toLowerCase();
    if (lower.indexOf("monitoring") === 0) {
        return "Monitoring";
    }
    if (lower.indexOf("scanning") === 0) {
        return "Scanning";
    }
    if (lower.indexOf("reloading") === 0) {
        return "Reloading";
    }
    if (lower.indexOf("rotating turret") >= 0) {
        return "Traverse";
    }
    if (lower.indexOf("waiting for driver") === 0) {
        return "Waiting";
    }
    if (lower.indexOf("operating the radio") >= 0 || lower.indexOf("beep boop") === 0) {
        return "Radio";
    }
    if (lower.indexOf("engaging") === 0) {
        return "Engaging";
    }
    return text;
}

export function row_fully_visible(y: any, row_h: any, body: any, pad: any = 2): boolean {
    const top = Number(y) || 0;
    const height = Math.max(0, Number(row_h) || 0);
    const bottom_pad = Math.max(0, Number(pad) || 0);
    if (body == null) {
        return false;
    }
    return top >= body.y && top + height <= body.y + body.h - bottom_pad;
}

export function turret_hit_columns(box: any): any {
    const pad = 8;
    const inner_w = Math.max(80, (box && box.w ? box.w : 240) - pad * 2);
    let status_w = 70;
    let dist_w = 52;
    let pen_w = 78;
    if (inner_w < 280) {
        status_w = 58;
        dist_w = 44;
        pen_w = 70;
    }
    const remain = Math.max(48, inner_w - status_w - dist_w - pen_w);
    const proj_w = Math.max(40, Math.round(remain * 0.50));
    const zone_w = Math.max(32, remain - proj_w);
    const x = box && box.x ? box.x : 0;
    return {
        pad: pad,
        status_x: x + pad,
        dist_x: x + pad + status_w,
        proj_x: x + pad + status_w + dist_w,
        pen_x: x + pad + status_w + dist_w + proj_w,
        zone_x: x + pad + status_w + dist_w + proj_w + pen_w,
        proj_w: proj_w,
        zone_w: zone_w,
        status_w: status_w,
        dist_w: dist_w,
        pen_w: pen_w,
    };
}
