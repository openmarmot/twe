/**
 * Image tool snippet generation, source patching, diffs, and pending
 * change undo against real vehicle / turret definition files.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { ImageTool } from "../code/tools/image_tool.js";
import {
    apply_edits_to_files,
    collect_pending_changes,
    edits_from_pending,
    generate_snippet,
    line_diff,
    patch_source,
    resolve_object_file,
    revert_part_field,
    snippet_has_legacy_python,
    unchanged_lines_identical,
} from "../code/tools/image_tool_patcher.js";

const root = path.resolve(".");

function read_def(rel: string): string {
    return fs.readFileSync(path.join(root, rel), "utf8");
}

function walk_defs(dir: string, out: string[]): void {
    const entries = fs.readdirSync(dir);
    for (const name of entries) {
        const full = path.join(dir, name);
        const stat = fs.statSync(full);
        if (stat.isDirectory()) {
            walk_defs(full, out);
        } else if (name.endsWith(".ts")) {
            out.push(path.relative(root, full).split(path.sep).join("/"));
        }
    }
}

test("snippets are TypeScript and drop the non-square warning", () => {
    const snippet = generate_snippet("american_m4a2", "M4A2", [
        {
            id: "turret:m4a2_turret:0",
            kind: "turret",
            label: "M4A2 Turret",
            identity: "m4a2_turret",
            role_name: null,
            bound_index: null,
            image_rotation_offset: [0, 0],
            position_offset: null,
            local_offset: [-12, 0],
            rotation_angle: 0,
            bound_radius: null,
            config_attr: null,
        },
        {
            id: "bound:0",
            kind: "bound_circle",
            label: "bound r34",
            identity: "american_m4a2",
            role_name: null,
            bound_index: 0,
            image_rotation_offset: null,
            position_offset: null,
            local_offset: [-52, 0],
            rotation_angle: 0,
            bound_radius: 34,
            config_attr: null,
        },
    ]);
    assert.equal(snippet.indexOf(".append("), -1);
    assert.equal(snippet.indexOf("is not square"), -1);
    assert.equal(snippet_has_legacy_python(snippet), false);
    assert.match(snippet, /z\.ai\.position_offset = \[-12, 0\];/);
    assert.match(snippet, /z\.bounding_circles\.push\(\[\[-52, 0\], 34\]\);/);
});

test("patcher updates existing offsets in real vehicle and turret files", () => {
    const turret_path = "code/engine/object_defs/vehicles/0_not_finished/american_m4a2/m4a2_turret.ts";
    const hull_mg_path = "code/engine/object_defs/vehicles/0_not_finished/american_m4a2/m4a2_hull_mg.ts";
    const gun_path = "code/engine/object_defs/vehicles/german/german_stug_iii/stug_iii_ausf_g_main_gun.ts";
    const vehicle_path = "code/engine/object_defs/vehicles/0_not_finished/american_37mm_m3/american_37mm_m3.ts";
    const stug_path = "code/engine/object_defs/vehicles/german/german_stug_iii/german_stug_iii_ausf_g.ts";

    const turret = read_def(turret_path);
    const patched_turret = patch_source(turret, [
        {
            file_path: turret_path,
            kind: "turret",
            field: "position_offset",
            assignment: "z.ai.position_offset",
            value_text: "[-11.5, 0.4]",
        },
        {
            file_path: turret_path,
            kind: "smoke",
            field: "offset",
            assignment: "z.ai.primary_weapon.ai.smoke_offset",
            value_text: "[-98, 1.2]",
        },
    ]);
    assert.match(patched_turret.text, /z\.ai\.position_offset = \[-11\.5, 0\.4\];/);
    assert.match(patched_turret.text, /z\.ai\.primary_weapon\.ai\.smoke_offset = \[-98, 1\.2\];/);
    assert.equal(unchanged_lines_identical(turret, patched_turret.text, [
        "z.ai.position_offset",
        "z.ai.primary_weapon.ai.smoke_offset",
    ]), true);

    const hull = read_def(hull_mg_path);
    const patched_hull = patch_source(hull, [{
        file_path: hull_mg_path,
        kind: "turret",
        field: "position_offset",
        assignment: "z.ai.position_offset",
        value_text: "[-53.4, 13]",
    }]);
    assert.match(patched_hull.text, /z\.ai\.position_offset = \[-53\.4, 13\];/);

    const gun = read_def(gun_path);
    const patched_gun = patch_source(gun, [{
        file_path: gun_path,
        kind: "turret",
        field: "image_rotation_offset",
        assignment: "z.image_rotation_offset",
        value_text: "[0, 23.2]",
    }]);
    assert.match(patched_gun.text, /z\.image_rotation_offset = \[0, 23\.2\];/);
    assert.equal(unchanged_lines_identical(gun, patched_gun.text, ["z.image_rotation_offset"]), true);

    const crew = read_def(vehicle_path);
    const patched_crew = patch_source(crew, [
        {
            file_path: vehicle_path,
            kind: "crew",
            field: "seat_offset",
            assignment: "role.seat_offset",
            value_text: "[8.5, -9]",
            role_name: "gunner",
        },
        {
            file_path: vehicle_path,
            kind: "crew",
            field: "seat_rotation",
            assignment: "role.seat_rotation",
            value_text: "90",
            role_name: "gunner",
        },
    ]);
    assert.match(patched_crew.text, /role\.seat_offset = \[8\.5, -9\];/);
    assert.match(patched_crew.text, /role\.seat_rotation = 90;/);
    assert.match(patched_crew.text, /role\.seat_offset = \[13, 20\];/);

    const stug = read_def(stug_path);
    const patched_stug = patch_source(stug, [{
        file_path: stug_path,
        kind: "bounding_circles",
        field: "offset",
        assignment: "z.bounding_circles.push",
        value_text: "[[-37.5, 0.2], 38]",
        bound_index: 0,
    }]);
    assert.match(patched_stug.text, /z\.bounding_circles\.push\(\[\[-37\.5, 0\.2\], 38\]\);/);
    assert.match(patched_stug.text, /z\.bounding_circles\.push\(\[\[0\.0, 0\.0\], 38\]\);/);
    assert.match(patched_stug.text, /z\.bounding_circles\.push\(\[\[38\.0, 0\.0\], 38\]\);/);
    const stug_old_lines = stug.split("\n");
    const stug_new_lines = patched_stug.text.split("\n");
    assert.equal(stug_old_lines.length, stug_new_lines.length);
    for (let i = 0; i < stug_old_lines.length; i++) {
        if (stug_old_lines[i].indexOf("bounding_circles.push([[(-(38.0)") !== -1) {
            continue;
        }
        assert.equal(stug_new_lines[i], stug_old_lines[i]);
    }
});

test("missing image_rotation_offset is inserted after position_offset", () => {
    const turret_path = "code/engine/object_defs/vehicles/0_not_finished/american_m4a2/m4a2_turret.ts";
    const turret = read_def(turret_path);
    assert.equal(turret.indexOf("z.image_rotation_offset"), -1);
    const patched = patch_source(turret, [{
        file_path: turret_path,
        kind: "turret",
        field: "image_rotation_offset",
        assignment: "z.image_rotation_offset",
        value_text: "[0, 23.2]",
    }]);
    const lines = patched.text.split("\n");
    const pos = lines.findIndex((line) => line.indexOf("z.ai.position_offset") !== -1);
    assert.ok(pos >= 0);
    assert.equal(lines[pos + 1].trim(), "z.image_rotation_offset = [0, 23.2];");
    assert.equal(unchanged_lines_identical(turret, patched.text, ["z.image_rotation_offset"]), true);
});

test("line diff marks only the edited assignment", () => {
    const old_text = "    z.ai.position_offset = [-12, 0];\n    z.weight = 1;\n";
    const new_text = "    z.ai.position_offset = [-11, 0];\n    z.weight = 1;\n";
    const diff = line_diff(old_text, new_text);
    const changed = diff.filter((line) => line.kind !== "equal");
    assert.equal(changed.length, 2);
    assert.equal(changed[0].kind, "del");
    assert.equal(changed[1].kind, "add");
});

test("object identities resolve to their register_object source files", () => {
    const files: string[] = [];
    walk_defs(path.join(root, "code", "engine", "object_defs"), files);
    const turret = resolve_object_file("m4a2_turret", files, (rel) => read_def(rel));
    const hull = resolve_object_file("american_m4a2", files, (rel) => read_def(rel));
    assert.equal(turret, "code/engine/object_defs/vehicles/0_not_finished/american_m4a2/m4a2_turret.ts");
    assert.equal(hull, "code/engine/object_defs/vehicles/0_not_finished/american_m4a2/american_m4a2.ts");
});

test("pending changes track each property and undo restores the loaded value", () => {
    const tool = new ImageTool([1200, 900]);
    assert.equal(tool.load_object_def("american_m4a2"), true);
    assert.equal(tool.pending_changes().length, 0);

    const turret = tool.image_objects.find((obj: any) => obj.identity === "m4a2_turret");
    const hull_mg = tool.image_objects.find((obj: any) => obj.identity === "m4a2_hull_mg");
    const circle = tool.image_objects.find((obj: any) => obj.kind === "bound_circle" && obj.bound_index === 0);
    assert.ok(turret);
    assert.ok(hull_mg);
    assert.ok(circle);

    const turret_pivot = turret.image_rotation_offset.slice();
    const hull_offset = hull_mg.local_offset.slice();
    const circle_offset = circle.local_offset.slice();

    tool.select_part(turret.part_id);
    tool.set_selected_pivot_values(0, 23.2);
    tool.select_part(hull_mg.part_id);
    tool.nudge_selected_offset(1.6, -3);
    assert.deepEqual(hull_mg.local_offset, [-53.4, 13]);
    tool.select_part(circle.part_id);
    tool.set_selected_pair("offset", -50, 1);

    const pending = tool.pending_changes();
    const summaries = pending.map((change: any) => change.summary);
    assert.ok(summaries.some((text: string) => text.indexOf("m4a2_turret") !== -1 && text.indexOf("image_rotation_offset") !== -1));
    assert.ok(summaries.some((text: string) => text.indexOf("m4a2_hull_mg") !== -1 && text.indexOf("position_offset") !== -1));
    assert.ok(summaries.some((text: string) => text.indexOf("bounding_circle #1") !== -1));

    const hull_change = pending.find((change: any) => change.part_id === hull_mg.part_id && change.field === "position_offset");
    assert.ok(hull_change);
    tool.undo_change(hull_change.id);
    assert.deepEqual(hull_mg.local_offset, hull_offset);
    assert.equal(tool.pending_changes().some((change: any) => change.id === hull_change.id), false);
    assert.ok(tool.pending_changes().length >= 2);

    tool.undo_all();
    assert.equal(tool.pending_changes().length, 0);
    assert.deepEqual(turret.image_rotation_offset, turret_pivot);
    assert.deepEqual(hull_mg.local_offset, hull_offset);
    assert.deepEqual(circle.local_offset, circle_offset);
});

test("pure pending-change helpers revert one field without touching others", () => {
    const baseline = [{
        id: "turret:m4a2_turret:0",
        kind: "turret",
        label: "M4A2 Turret",
        identity: "m4a2_turret",
        role_name: null,
        bound_index: null,
        image_rotation_offset: [0, 0] as [number, number],
        position_offset: null,
        local_offset: [-12, 0] as [number, number],
        rotation_angle: 0,
        bound_radius: null,
        config_attr: null,
    }];
    const current = [{
        ...baseline[0],
        image_rotation_offset: [0, 23.2] as [number, number],
        local_offset: [-11, 1] as [number, number],
    }];
    const pending = collect_pending_changes(baseline, current);
    assert.equal(pending.length, 2);
    const reverted = revert_part_field(current[0], baseline[0], "image_rotation_offset");
    assert.deepEqual(reverted.image_rotation_offset, [0, 0]);
    assert.deepEqual(reverted.local_offset, [-11, 1]);
});

test("save patches group edits by file and keep unrelated lines", () => {
    const turret_path = "code/engine/object_defs/vehicles/0_not_finished/american_m4a2/m4a2_turret.ts";
    const sources = { [turret_path]: read_def(turret_path) };
    const parts = [{
        id: "turret:m4a2_turret:0",
        kind: "turret",
        label: "M4A2 Turret",
        identity: "m4a2_turret",
        role_name: null,
        bound_index: null,
        image_rotation_offset: [0, 23.2] as [number, number],
        position_offset: null,
        local_offset: [-12, 0] as [number, number],
        rotation_angle: 0,
        bound_radius: null,
        config_attr: null,
    }];
    const baseline = [{
        ...parts[0],
        image_rotation_offset: [0, 0] as [number, number],
    }];
    const pending = collect_pending_changes(baseline, parts);
    const edits = edits_from_pending(pending, parts, () => turret_path);
    const patches = apply_edits_to_files(sources, edits);
    assert.equal(patches.length, 1);
    assert.match(patches[0].new_text, /z\.image_rotation_offset = \[0, 23\.2\];/);
    assert.equal(patches[0].old_text.indexOf("z.name = \"M4A2 Turret\""), patches[0].new_text.indexOf("z.name = \"M4A2 Turret\"") >= 0 ? patches[0].old_text.indexOf("z.name = \"M4A2 Turret\"") : -1);
    assert.ok(patches[0].new_text.indexOf("z.name = \"M4A2 Turret\"") !== -1);
});
