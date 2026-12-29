/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Pure helpers for the image tool studio: TypeScript snippets, source
 * patching, line diffs, object-def path resolution, and pending-change
 * tracking. No pygame, no DOM, no filesystem writes.
 */

export const REGISTER_RE = /(?:@)?register_object\(\s*["']([^"']+)["']\s*\)/g;

export type Pair = [number, number];

export type PartState = {
    id: string;
    kind: string;
    label: string;
    identity: string;
    role_name: string | null;
    role_index: number | null;
    part_index: number | null;
    spawn_index: number | null;
    bound_index: number | null;
    image_rotation_offset: Pair | null;
    position_offset: Pair | null;
    local_offset: Pair | null;
    rotation_angle: number | null;
    bound_radius: number | null;
    config_attr: string | null;
};

export type PendingChange = {
    id: string;
    part_id: string;
    part_label: string;
    field: string;
    original: any;
    current: any;
    summary: string;
};

export type SourceEdit = {
    file_path: string;
    kind: string;
    field: string;
    assignment: string;
    value_text: string;
    role_name?: string | null;
    role_index?: number | null;
    part_index?: number | null;
    spawn_index?: number | null;
    bound_index?: number | null;
    part_identity?: string | null;
    barrel_index?: number | null;
    change_id?: string | null;
    change_ids?: string[] | null;
};

export type DiffLine = {
    kind: "equal" | "del" | "add";
    text: string;
};

export type FilePatch = {
    file_path: string;
    old_text: string;
    new_text: string;
    diff: DiffLine[];
    warnings: string[];
    applied_ids: string[];
    skipped_ids: string[];
};

export function clone_pair(pair: any): Pair | null {
    if (!Array.isArray(pair) || pair.length < 2) {
        return null;
    }
    return [Number(pair[0]), Number(pair[1])];
}

export function clone_value(value: any): any {
    if (Array.isArray(value)) {
        return value.map((item) => (Array.isArray(item) ? clone_value(item) : item));
    }
    return value;
}

export function round_tenth(value: number): number {
    const rounded = Math.round(Number(value) * 10) / 10;
    if (Object.is(rounded, -0)) {
        return 0;
    }
    return rounded;
}

export function ts_number(value: number): string {
    const rounded = round_tenth(value);
    if (Number.isInteger(rounded)) {
        return String(rounded);
    }
    return String(rounded);
}

export function ts_pair(pair: any): string {
    const clean = clone_pair(pair) || [0, 0];
    return "[" + ts_number(clean[0]) + ", " + ts_number(clean[1]) + "]";
}

export function values_equal(a: any, b: any): boolean {
    if (a === b) {
        return true;
    }
    if (a == null || b == null) {
        return a == null && b == null;
    }
    if (typeof a === "number" && typeof b === "number") {
        return round_tenth(a) === round_tenth(b);
    }
    if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length !== b.length) {
            return false;
        }
        for (let i = 0; i < a.length; i++) {
            if (!values_equal(a[i], b[i])) {
                return false;
            }
        }
        return true;
    }
    return false;
}

export function format_value(value: any): string {
    if (Array.isArray(value) && value.length >= 2 && !Array.isArray(value[0])) {
        return ts_pair(value);
    }
    if (typeof value === "number") {
        return ts_number(value);
    }
    if (value == null) {
        return "null";
    }
    return String(value);
}

export function field_label(field: string): string {
    if (field === "image_rotation_offset") {
        return "image_rotation_offset";
    }
    if (field === "position_offset") {
        return "position_offset";
    }
    if (field === "local_offset") {
        return "offset";
    }
    if (field === "rotation_angle") {
        return "rotation";
    }
    if (field === "bound_radius") {
        return "radius";
    }
    return field;
}

export function part_display_name(part: PartState): string {
    if (part.kind === "crew") {
        return "crew: " + (part.role_name || part.label);
    }
    if (part.kind === "bound_circle") {
        const index = part.bound_index == null ? 0 : part.bound_index;
        return "bounding_circle #" + String(index + 1);
    }
    if (part.identity) {
        return part.identity;
    }
    return part.label;
}

export function snapshot_fields(part: PartState): Record<string, any> {
    const fields: Record<string, any> = {};
    if (part.kind === "base" || part.kind === "turret" || part.kind === "rotor") {
        if (part.image_rotation_offset !== null) {
            fields["image_rotation_offset"] = clone_pair(part.image_rotation_offset);
        }
        if (part.kind !== "base" && part.local_offset !== null) {
            fields["position_offset"] = clone_pair(part.local_offset);
        }
        if (part.kind === "base" && part.position_offset !== null) {
            fields["position_offset"] = clone_pair(part.position_offset);
        }
    } else if (part.kind === "crew") {
        fields["seat_offset"] = clone_pair(part.local_offset);
        fields["seat_rotation"] = part.rotation_angle == null ? 0 : part.rotation_angle;
    } else if (part.kind === "smoke" || part.kind === "track") {
        fields["offset"] = clone_pair(part.local_offset);
    } else if (part.kind === "bound_circle") {
        fields["offset"] = clone_pair(part.local_offset);
        fields["radius"] = part.bound_radius;
    }
    return fields;
}

export function collect_pending_changes(baseline: PartState[], current: PartState[]): PendingChange[] {
    const by_id = new Map<string, PartState>();
    for (let i = 0; i < baseline.length; i++) {
        by_id.set(baseline[i].id, baseline[i]);
    }
    const changes: PendingChange[] = [];
    for (let i = 0; i < current.length; i++) {
        const now = current[i];
        const was = by_id.get(now.id);
        if (!was) {
            continue;
        }
        const old_fields = snapshot_fields(was);
        const new_fields = snapshot_fields(now);
        const keys = Object.keys(new_fields);
        for (let k = 0; k < keys.length; k++) {
            const field = keys[k];
            if (values_equal(old_fields[field], new_fields[field])) {
                continue;
            }
            const name = part_display_name(now);
            changes.push({
                id: now.id + "." + field,
                part_id: now.id,
                part_label: name,
                field: field,
                original: clone_value(old_fields[field]),
                current: clone_value(new_fields[field]),
                summary: name + " · " + field + ": " + format_value(old_fields[field])
                    + " → " + format_value(new_fields[field]),
            });
        }
    }
    return changes;
}

export function revert_part_field(part: PartState, baseline: PartState, field: string): PartState {
    const next: PartState = {
        id: part.id,
        kind: part.kind,
        label: part.label,
        identity: part.identity,
        role_name: part.role_name,
        role_index: part.role_index,
        part_index: part.part_index,
        spawn_index: part.spawn_index,
        bound_index: part.bound_index,
        image_rotation_offset: clone_pair(part.image_rotation_offset),
        position_offset: clone_pair(part.position_offset),
        local_offset: clone_pair(part.local_offset),
        rotation_angle: part.rotation_angle,
        bound_radius: part.bound_radius,
        config_attr: part.config_attr,
    };
    if (field === "image_rotation_offset") {
        next.image_rotation_offset = clone_pair(baseline.image_rotation_offset);
    } else if (field === "position_offset") {
        if (part.kind === "base") {
            next.position_offset = clone_pair(baseline.position_offset);
        } else {
            next.local_offset = clone_pair(baseline.local_offset);
        }
    } else if (field === "seat_offset" || field === "offset") {
        next.local_offset = clone_pair(baseline.local_offset);
    } else if (field === "seat_rotation") {
        next.rotation_angle = baseline.rotation_angle;
    } else if (field === "radius") {
        next.bound_radius = baseline.bound_radius;
    }
    return next;
}

export function revert_all_parts(baseline: PartState[]): PartState[] {
    const out: PartState[] = [];
    for (let i = 0; i < baseline.length; i++) {
        const part = baseline[i];
        out.push({
            id: part.id,
            kind: part.kind,
            label: part.label,
            identity: part.identity,
            role_name: part.role_name,
            role_index: part.role_index,
            part_index: part.part_index,
            spawn_index: part.spawn_index,
            bound_index: part.bound_index,
            image_rotation_offset: clone_pair(part.image_rotation_offset),
            position_offset: clone_pair(part.position_offset),
            local_offset: clone_pair(part.local_offset),
            rotation_angle: part.rotation_angle,
            bound_radius: part.bound_radius,
            config_attr: part.config_attr,
        });
    }
    return out;
}

export function snippet_lines_for_part(part: PartState): string[] {
    const lines: string[] = [];
    if (part.kind === "smoke" || part.kind === "track") {
        if (part.config_attr && part.local_offset) {
            lines.push(part.config_attr + " = " + ts_pair(part.local_offset) + ";");
        }
        return lines;
    }
    if (part.kind === "crew") {
        if (part.local_offset) {
            lines.push("role.seat_offset = " + ts_pair(part.local_offset) + ";");
        }
        lines.push("role.seat_rotation = " + ts_number(part.rotation_angle == null ? 0 : part.rotation_angle) + ";");
        return lines;
    }
    if (part.kind === "bound_circle") {
        if (part.local_offset) {
            const radius = part.bound_radius == null ? 0 : part.bound_radius;
            lines.push("z.bounding_circles.push([" + ts_pair(part.local_offset) + ", " + ts_number(radius) + "]);");
        }
        return lines;
    }
    if ((part.kind === "turret" || part.kind === "rotor") && part.local_offset) {
        lines.push("z.ai.position_offset = " + ts_pair(part.local_offset) + ";");
    }
    if (part.kind === "base" || part.kind === "turret" || part.kind === "rotor") {
        if (part.image_rotation_offset) {
            lines.push("z.image_rotation_offset = " + ts_pair(part.image_rotation_offset) + ";");
        }
    }
    if (part.kind === "base" && part.position_offset) {
        lines.push("z.ai.position_offset = " + ts_pair(part.position_offset) + ";");
    }
    return lines;
}

export function generate_snippet(object_type: string, object_name: string, parts: PartState[]): string {
    const lines: string[] = [];
    lines.push("// " + object_type + (object_name && object_name !== object_type ? "  " + object_name : ""));
    const groups: [string, string[]][] = [
        ["hull / turrets / rotors", ["base", "turret", "rotor"]],
        ["muzzle smoke", ["smoke"]],
        ["crew", ["crew"]],
        ["tracks", ["track"]],
        ["bounding circles", ["bound_circle"]],
    ];
    for (let g = 0; g < groups.length; g++) {
        const title = groups[g][0];
        const kinds = groups[g][1];
        const members = parts.filter((part) => kinds.indexOf(part.kind) !== -1);
        if (!members.length) {
            continue;
        }
        lines.push("");
        lines.push("// " + title);
        for (let i = 0; i < members.length; i++) {
            const part = members[i];
            lines.push("// " + part_display_name(part));
            const body = snippet_lines_for_part(part);
            for (let b = 0; b < body.length; b++) {
                lines.push(body[b]);
            }
        }
    }
    return lines.join("\n") + "\n";
}

export function snippet_has_legacy_python(text: string): boolean {
    return text.indexOf(".append(") !== -1 || text.indexOf("is not square") !== -1;
}

function detect_eol(source: string): string {
    return source.indexOf("\r\n") !== -1 ? "\r\n" : "\n";
}

function split_keep_eol(source: string): { lines: string[]; eol: string; trailing: boolean } {
    const eol = detect_eol(source);
    const trailing = source.endsWith("\n");
    const raw = source.split(/\r?\n/);
    if (trailing && raw.length && raw[raw.length - 1] === "") {
        raw.pop();
    }
    return { lines: raw, eol: eol, trailing: trailing };
}

function join_lines(lines: string[], eol: string, trailing: boolean): string {
    let text = lines.join(eol);
    if (trailing) {
        text += eol;
    }
    return text;
}

function indent_of(line: string): string {
    const match = line.match(/^[ \t]*/);
    return match ? match[0] : "";
}

function replace_assignment_rhs(line: string, assignment: string, value_text: string): string | null {
    const escaped = assignment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp("^(\\s*" + escaped + "\\s*=\\s*)(.+?)(\\s*;?\\s*(?://.*)?)?$");
    const match = line.match(re);
    if (!match) {
        return null;
    }
    const suffix = match[3] && match[3].indexOf(";") !== -1 ? ";" : ";";
    const comment = match[3] && match[3].indexOf("//") !== -1
        ? match[3].slice(match[3].indexOf("//"))
        : "";
    const pad = comment ? " " : "";
    return match[1] + value_text + suffix + (comment ? pad + comment : "");
}

function find_assignment_line(lines: string[], assignment: string, start: number = 0, end: number = -1): number {
    const last = end < 0 ? lines.length : end;
    const escaped = assignment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp("^\\s*" + escaped + "\\s*=");
    for (let i = start; i < last; i++) {
        if (re.test(lines[i])) {
            return i;
        }
    }
    return -1;
}

type CrewBlock = {
    start: number;
    end: number;
    var_name: string;
    role_name: string;
    loop: boolean;
};

function loop_generated(lines: string[], start: number): boolean {
    const indent = indent_of(lines[start]).length;
    for (let i = start - 1; i >= 0; i--) {
        if (!lines[i].trim()) {
            continue;
        }
        const ind = indent_of(lines[i]).length;
        if (ind < indent && /for\s*\(/.test(lines[i])) {
            return true;
        }
        if (ind < indent) {
            return false;
        }
    }
    return false;
}

function list_crew_blocks(lines: string[]): CrewBlock[] {
    const blocks: CrewBlock[] = [];
    const start_re = /^(\s*)(?:([A-Za-z_][A-Za-z0-9_]*)\s*=\s*)?new VehicleRole\(\s*["']([^"']+)["']/;
    for (let i = 0; i < lines.length; i++) {
        const match = lines[i].match(start_re);
        if (!match) {
            continue;
        }
        let end = lines.length;
        for (let j = i + 1; j < lines.length; j++) {
            if (/new VehicleRole\(/.test(lines[j]) || /for\s*\(/.test(lines[j])) {
                end = j;
                break;
            }
        }
        blocks.push({
            start: i,
            end: end,
            var_name: match[2] || "role",
            role_name: match[3],
            loop: loop_generated(lines, i),
        });
    }
    return blocks;
}

function find_role_block(lines: string[], role_name: string, role_index: number = 0): CrewBlock | null {
    const matches = list_crew_blocks(lines).filter((block) => block.role_name === role_name);
    if (role_index >= 0 && role_index < matches.length) {
        return matches[role_index];
    }
    return null;
}

function find_bound_circle_line(lines: string[], index: number): number {
    let seen = 0;
    for (let i = 0; i < lines.length; i++) {
        if (/z\.bounding_circles\.push\(/.test(lines[i])) {
            if (seen === index) {
                return i;
            }
            seen += 1;
        }
    }
    return -1;
}

function find_spawn_override_line(lines: string[], identity: string, attr: string, occurrence: number = 0): number {
    const spawn_re = new RegExp("spawn_object\\([^\\)]*[\"']" + identity.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[\"']");
    let seen = 0;
    let var_name: string | null = null;
    let spawn_at = -1;
    for (let i = 0; i < lines.length; i++) {
        if (!spawn_re.test(lines[i])) {
            continue;
        }
        const assign = lines[i].match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/);
        if (!assign) {
            continue;
        }
        if (seen === occurrence) {
            var_name = assign[1];
            spawn_at = i;
            break;
        }
        seen += 1;
    }
    if (var_name === null || spawn_at < 0) {
        return -1;
    }
    const escaped_attr = attr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp("^\\s*" + var_name + "\\." + escaped_attr + "\\s*=");
    for (let i = spawn_at; i < lines.length; i++) {
        if (re.test(lines[i])) {
            return i;
        }
        if (i > spawn_at && spawn_re.test(lines[i])) {
            break;
        }
    }
    return -1;
}

function find_py_get_turret_override(lines: string[], turret_index: number): number {
    const re = new RegExp("py_get\\(\\s*z\\.ai\\.turrets\\s*,\\s*" + String(turret_index) + "\\s*\\)\\.ai\\.position_offset\\s*=");
    for (let i = 0; i < lines.length; i++) {
        if (re.test(lines[i])) {
            return i;
        }
    }
    return -1;
}

export function vehicle_overrides_part_offset(
    source: string,
    identity: string,
    kind: string,
    part_index: number,
    spawn_index: number = 0,
): boolean {
    const lines = split_keep_eol(source).lines;
    if (kind === "turret" && find_py_get_turret_override(lines, part_index) >= 0) {
        return true;
    }
    return find_spawn_override_line(lines, identity, "ai.position_offset", spawn_index) >= 0;
}

function edit_change_ids(edit: SourceEdit): string[] {
    if (edit.change_ids && edit.change_ids.length) {
        return edit.change_ids.slice();
    }
    if (edit.change_id) {
        return [edit.change_id];
    }
    return [];
}

function insert_after(lines: string[], index: number, text: string): void {
    lines.splice(index + 1, 0, text);
}

function insert_before_return(lines: string[], text: string): void {
    for (let i = lines.length - 1; i >= 0; i--) {
        if (/^\s*return z;/.test(lines[i])) {
            lines.splice(i, 0, text);
            return;
        }
    }
    lines.push(text);
}

export function patch_source(source: string, edits: SourceEdit[]): {
    text: string;
    warnings: string[];
    applied_ids: string[];
    skipped_ids: string[];
} {
    const split = split_keep_eol(source);
    const lines = split.lines;
    const warnings: string[] = [];
    const applied_ids: string[] = [];
    const skipped_ids: string[] = [];

    function skip(edit: SourceEdit, reason: string): void {
        warnings.push(reason);
        const ids = edit_change_ids(edit);
        for (let i = 0; i < ids.length; i++) {
            skipped_ids.push(ids[i]);
        }
    }

    function apply_ok(edit: SourceEdit): void {
        const ids = edit_change_ids(edit);
        for (let i = 0; i < ids.length; i++) {
            applied_ids.push(ids[i]);
        }
    }

    for (let e = 0; e < edits.length; e++) {
        const edit = edits[e];
        if (edit.kind === "crew" && edit.role_name) {
            const role_index = edit.role_index == null ? 0 : edit.role_index;
            const block = find_role_block(lines, edit.role_name, role_index);
            if (block === null) {
                skip(edit, "skipped — copy manually: no VehicleRole block for " + edit.role_name
                    + " occurrence " + String(role_index));
                continue;
            }
            if (block.loop) {
                skip(edit, "skipped — copy manually: loop-generated " + edit.role_name + " seats cannot be patched safely");
                continue;
            }
            const field_name = edit.field === "seat_rotation" ? "seat_rotation" : "seat_offset";
            const assignment = block.var_name + "." + field_name;
            const found = find_assignment_line(lines, assignment, block.start, block.end);
            if (found >= 0) {
                const next = replace_assignment_rhs(lines[found], assignment, edit.value_text);
                if (next !== null) {
                    lines[found] = next;
                    apply_ok(edit);
                } else {
                    skip(edit, "could not rewrite " + assignment);
                }
            } else {
                const indent = indent_of(lines[block.start]) || "    ";
                let insert_at = block.end - 1;
                for (let i = block.start; i < block.end; i++) {
                    if (/vehicle_crew\.push/.test(lines[i])) {
                        insert_at = i - 1;
                        break;
                    }
                }
                insert_after(lines, insert_at, indent + assignment + " = " + edit.value_text + ";");
                apply_ok(edit);
            }
            continue;
        }

        if (edit.kind === "bounding_circles") {
            const index = edit.bound_index == null ? 0 : edit.bound_index;
            const found = find_bound_circle_line(lines, index);
            if (found < 0) {
                skip(edit, "missing bounding_circles.push #" + String(index + 1));
                continue;
            }
            const indent = indent_of(lines[found]);
            const comment_match = lines[found].match(/\/\/.*$/);
            const comment = comment_match ? " " + comment_match[0] : "";
            lines[found] = indent + "z.bounding_circles.push(" + edit.value_text + ");" + comment;
            apply_ok(edit);
            continue;
        }

        if (edit.kind === "turret" || edit.kind === "rotor") {
            if (edit.field === "position_offset") {
                const part_index = edit.part_index == null ? 0 : edit.part_index;
                if (edit.kind === "turret") {
                    const py_get_line = find_py_get_turret_override(lines, part_index);
                    if (py_get_line >= 0) {
                        const assignment = "py_get(z.ai.turrets, " + String(part_index) + ").ai.position_offset";
                        const next = replace_assignment_rhs(lines[py_get_line], assignment, edit.value_text);
                        if (next !== null) {
                            lines[py_get_line] = next;
                            apply_ok(edit);
                            continue;
                        }
                    }
                }
                if (edit.part_identity) {
                    const spawn_index = edit.spawn_index == null ? 0 : edit.spawn_index;
                    const override = find_spawn_override_line(lines, edit.part_identity, "ai.position_offset", spawn_index);
                    if (override >= 0) {
                        const assign_match = lines[override].match(/^\s*([A-Za-z_][A-Za-z0-9_]*\.ai\.position_offset)/);
                        const assignment = assign_match ? assign_match[1] : edit.assignment;
                        const next = replace_assignment_rhs(lines[override], assignment, edit.value_text);
                        if (next !== null) {
                            lines[override] = next;
                            apply_ok(edit);
                            continue;
                        }
                    }
                }
            }
        }

        const found = find_assignment_line(lines, edit.assignment);
        if (found >= 0) {
            const next = replace_assignment_rhs(lines[found], edit.assignment, edit.value_text);
            if (next !== null) {
                lines[found] = next;
                apply_ok(edit);
            } else {
                skip(edit, "could not rewrite " + edit.assignment);
            }
            continue;
        }

        if (edit.field === "image_rotation_offset") {
            const anchor = find_assignment_line(lines, "z.ai.position_offset");
            const indent = anchor >= 0 ? indent_of(lines[anchor]) : "    ";
            const inserted = indent + "z.image_rotation_offset = " + edit.value_text + ";";
            if (anchor >= 0) {
                insert_after(lines, anchor, inserted);
            } else {
                insert_before_return(lines, inserted);
            }
            apply_ok(edit);
            continue;
        }

        if (edit.kind === "track") {
            insert_before_return(lines, "    " + edit.assignment + " = " + edit.value_text + ";");
            apply_ok(edit);
            continue;
        }

        skip(edit, "could not patch " + edit.assignment + " in " + edit.file_path);
    }

    return {
        text: join_lines(lines, split.eol, split.trailing),
        warnings: warnings,
        applied_ids: applied_ids,
        skipped_ids: skipped_ids,
    };
}

export function line_diff(old_text: string, new_text: string): DiffLine[] {
    const a = split_keep_eol(old_text).lines;
    const b = split_keep_eol(new_text).lines;
    const n = a.length;
    const m = b.length;
    const dp: number[][] = [];
    for (let i = 0; i <= n; i++) {
        dp[i] = [];
        for (let j = 0; j <= m; j++) {
            dp[i][j] = 0;
        }
    }
    for (let i = n - 1; i >= 0; i--) {
        for (let j = m - 1; j >= 0; j--) {
            if (a[i] === b[j]) {
                dp[i][j] = dp[i + 1][j + 1] + 1;
            } else {
                dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
            }
        }
    }
    const out: DiffLine[] = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
        if (a[i] === b[j]) {
            out.push({ kind: "equal", text: a[i] });
            i += 1;
            j += 1;
        } else if (dp[i + 1][j] >= dp[i][j + 1]) {
            out.push({ kind: "del", text: a[i] });
            i += 1;
        } else {
            out.push({ kind: add_kind(), text: b[j] });
            j += 1;
        }
    }
    while (i < n) {
        out.push({ kind: "del", text: a[i] });
        i += 1;
    }
    while (j < m) {
        out.push({ kind: "add", text: b[j] });
        j += 1;
    }
    return out;
}

function add_kind(): "add" {
    return "add";
}

export function diff_hunks(diff: DiffLine[], context: number = 2): DiffLine[] {
    const keep = new Array(diff.length).fill(false);
    for (let i = 0; i < diff.length; i++) {
        if (diff[i].kind === "equal") {
            continue;
        }
        const from = Math.max(0, i - context);
        const to = Math.min(diff.length - 1, i + context);
        for (let k = from; k <= to; k++) {
            keep[k] = true;
        }
    }
    const out: DiffLine[] = [];
    for (let i = 0; i < diff.length; i++) {
        if (keep[i]) {
            out.push(diff[i]);
        }
    }
    return out;
}

export function unchanged_lines_identical(old_text: string, new_text: string, changed_needles: string[]): boolean {
    const old_lines = split_keep_eol(old_text).lines;
    const new_lines = split_keep_eol(new_text).lines;
    const old_kept: string[] = [];
    const new_kept: string[] = [];
    for (let i = 0; i < old_lines.length; i++) {
        if (!line_matches_any(old_lines[i], changed_needles)) {
            old_kept.push(old_lines[i]);
        }
    }
    for (let i = 0; i < new_lines.length; i++) {
        if (!line_matches_any(new_lines[i], changed_needles)) {
            new_kept.push(new_lines[i]);
        }
    }
    if (old_kept.length !== new_kept.length) {
        return false;
    }
    for (let i = 0; i < old_kept.length; i++) {
        if (old_kept[i] !== new_kept[i]) {
            return false;
        }
    }
    return true;
}

function line_matches_any(line: string, needles: string[]): boolean {
    for (let i = 0; i < needles.length; i++) {
        if (line.indexOf(needles[i]) !== -1) {
            return true;
        }
    }
    return false;
}

export function identities_in_source(source: string): string[] {
    const found: string[] = [];
    const re = new RegExp(REGISTER_RE.source, "g");
    let match = re.exec(source);
    while (match !== null) {
        found.push(match[1]);
        match = re.exec(source);
    }
    return found;
}

export function resolve_object_file(
    identity: string,
    files: string[],
    read_text: (path: string) => string | null,
): string | null {
    const candidates: string[] = [];
    for (let i = 0; i < files.length; i++) {
        const rel = files[i].replace(/\\/g, "/");
        if (rel.indexOf("object_defs/") === -1 || !rel.endsWith(".ts")) {
            continue;
        }
        candidates.push(rel);
    }
    const stem = identity + ".ts";
    for (let i = 0; i < candidates.length; i++) {
        if (candidates[i].endsWith("/" + stem) || candidates[i] === stem) {
            const text = read_text(candidates[i]);
            if (text && identities_in_source(text).indexOf(identity) !== -1) {
                return candidates[i];
            }
        }
    }
    for (let i = 0; i < candidates.length; i++) {
        const text = read_text(candidates[i]);
        if (text && identities_in_source(text).indexOf(identity) !== -1) {
            return candidates[i];
        }
    }
    return null;
}

export function edits_from_pending(
    changes: PendingChange[],
    parts: PartState[],
    file_for_part: (part: PartState, field: string) => string | null,
): SourceEdit[] {
    const by_id = new Map<string, PartState>();
    for (let i = 0; i < parts.length; i++) {
        by_id.set(parts[i].id, parts[i]);
    }
    const edits: SourceEdit[] = [];
    for (let i = 0; i < changes.length; i++) {
        const change = changes[i];
        const part = by_id.get(change.part_id);
        if (!part) {
            continue;
        }
        const file_path = file_for_part(part, change.field);
        if (!file_path) {
            continue;
        }
        if (part.kind === "crew") {
            edits.push({
                file_path: file_path,
                kind: "crew",
                field: change.field,
                assignment: change.field === "seat_rotation" ? "role.seat_rotation" : "role.seat_offset",
                value_text: format_value(change.current),
                role_name: part.role_name,
                role_index: part.role_index,
                part_identity: part.identity,
                change_id: change.id,
            });
            continue;
        }
        if (part.kind === "bound_circle") {
            const radius = change.field === "radius" ? change.current : part.bound_radius;
            const offset = change.field === "offset" ? change.current : part.local_offset;
            edits.push({
                file_path: file_path,
                kind: "bounding_circles",
                field: change.field,
                assignment: "z.bounding_circles.push",
                value_text: "[" + ts_pair(offset) + ", " + ts_number(radius == null ? 0 : Number(radius)) + "]",
                bound_index: part.bound_index,
                part_identity: part.identity,
                change_id: change.id,
            });
            continue;
        }
        if (part.kind === "smoke" || part.kind === "track") {
            edits.push({
                file_path: file_path,
                kind: part.kind,
                field: change.field,
                assignment: part.config_attr || "",
                value_text: format_value(change.current),
                part_identity: part.identity,
                change_id: change.id,
            });
            continue;
        }
        if (change.field === "image_rotation_offset") {
            edits.push({
                file_path: file_path,
                kind: part.kind,
                field: change.field,
                assignment: "z.image_rotation_offset",
                value_text: format_value(change.current),
                part_identity: part.identity,
                part_index: part.part_index,
                spawn_index: part.spawn_index,
                change_id: change.id,
            });
            continue;
        }
        if (change.field === "position_offset") {
            edits.push({
                file_path: file_path,
                kind: part.kind,
                field: change.field,
                assignment: "z.ai.position_offset",
                value_text: format_value(change.current),
                part_identity: part.identity,
                part_index: part.part_index,
                spawn_index: part.spawn_index,
                change_id: change.id,
            });
        }
    }
    return merge_bound_edits(edits);
}

function merge_bound_edits(edits: SourceEdit[]): SourceEdit[] {
    const out: SourceEdit[] = [];
    const seen = new Map<string, number>();
    for (let i = 0; i < edits.length; i++) {
        const edit = edits[i];
        if (edit.kind !== "bounding_circles") {
            out.push(edit);
            continue;
        }
        const key = edit.file_path + "#" + String(edit.bound_index);
        if (seen.has(key)) {
            const prev = out[seen.get(key) as number];
            const merged_ids = edit_change_ids(prev).concat(edit_change_ids(edit));
            edit.change_ids = merged_ids;
            edit.change_id = merged_ids.length ? merged_ids[0] : edit.change_id;
            out[seen.get(key) as number] = edit;
        } else {
            seen.set(key, out.length);
            out.push(edit);
        }
    }
    return out;
}

export function apply_edits_to_files(
    sources: Record<string, string>,
    edits: SourceEdit[],
): FilePatch[] {
    const grouped = new Map<string, SourceEdit[]>();
    for (let i = 0; i < edits.length; i++) {
        const path = edits[i].file_path;
        if (!grouped.has(path)) {
            grouped.set(path, []);
        }
        grouped.get(path)!.push(edits[i]);
    }
    const patches: FilePatch[] = [];
    for (const pair of grouped) {
        const file_path = pair[0];
        const file_edits = pair[1];
        const old_text = sources[file_path];
        if (old_text == null) {
            patches.push({
                file_path: file_path,
                old_text: "",
                new_text: "",
                diff: [],
                warnings: ["missing source for " + file_path],
                applied_ids: [],
                skipped_ids: file_edits.reduce((ids: string[], edit) => ids.concat(edit_change_ids(edit)), []),
            });
            continue;
        }
        const patched = patch_source(old_text, file_edits);
        patches.push({
            file_path: file_path,
            old_text: old_text,
            new_text: patched.text,
            diff: line_diff(old_text, patched.text),
            warnings: patched.warnings,
            applied_ids: patched.applied_ids,
            skipped_ids: patched.skipped_ids,
        });
    }
    return patches;
}

export function file_system_access_supported(root: any = globalThis): boolean {
    return !!(root && typeof root.showDirectoryPicker === "function");
}

export function baseline_after_saved_changes(
    baseline: PartState[],
    current: PartState[],
    saved_ids: string[],
): PartState[] {
    const saved = new Set(saved_ids);
    const current_by_id = new Map<string, PartState>();
    for (let i = 0; i < current.length; i++) {
        current_by_id.set(current[i].id, current[i]);
    }
    const out: PartState[] = [];
    for (let i = 0; i < baseline.length; i++) {
        const was = baseline[i];
        const now = current_by_id.get(was.id) || was;
        const next = revert_all_parts([was])[0];
        const fields = snapshot_fields(now);
        const keys = Object.keys(fields);
        for (let k = 0; k < keys.length; k++) {
            const field = keys[k];
            if (!saved.has(was.id + "." + field)) {
                continue;
            }
            if (field === "image_rotation_offset") {
                next.image_rotation_offset = clone_pair(now.image_rotation_offset);
            } else if (field === "position_offset") {
                if (now.kind === "base") {
                    next.position_offset = clone_pair(now.position_offset);
                } else {
                    next.local_offset = clone_pair(now.local_offset);
                }
            } else if (field === "seat_offset" || field === "offset") {
                next.local_offset = clone_pair(now.local_offset);
            } else if (field === "seat_rotation") {
                next.rotation_angle = now.rotation_angle;
            } else if (field === "radius") {
                next.bound_radius = now.bound_radius;
            }
        }
        out.push(next);
    }
    return out;
}

export function unmapped_change_ids(
    changes: PendingChange[],
    parts: PartState[],
    file_for_part: (part: PartState, field: string) => string | null,
): string[] {
    const by_id = new Map<string, PartState>();
    for (let i = 0; i < parts.length; i++) {
        by_id.set(parts[i].id, parts[i]);
    }
    const skipped: string[] = [];
    for (let i = 0; i < changes.length; i++) {
        const part = by_id.get(changes[i].part_id);
        if (!part || !file_for_part(part, changes[i].field)) {
            skipped.push(changes[i].id);
        }
    }
    return skipped;
}
