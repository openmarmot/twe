/**
 * Squad and projectile studio helpers: rect hit testing without
 * collidepoint, hover that used to crash, pending-change undo, and
 * precise one-row game_data.ts patches.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";

import * as log from "../code/engine/log.js";
import { point_in_rect } from "../code/tools/data_tool_studio.js";
import {
    apply_row_updates,
    find_table_row,
    replace_table_row,
    rewrite_row_fields,
    table_row_lines,
} from "../code/tools/game_data_patcher.js";
import { baseline_conflicts } from "../code/tools/data_tool_studio.js";
import { SQUAD_FIELDS, PROJECTILE_FIELDS } from "../code/tools/game_data_patcher.js";
import {
    ProjectileReview,
    load_projectiles,
} from "../code/tools/projectile_data_tool.js";
import {
    SquadReview,
    load_squads,
} from "../code/tools/squad_data_tool.js";
import { pygame } from "../code/ts_compat/tools_pygame.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

test("point_in_rect hits without Rect.collidepoint", () => {
    const rect = pygame.Rect(10, 20, 30, 40);
    assert.equal(point_in_rect(rect, [10, 20]), true);
    assert.equal(point_in_rect(rect, [39, 59]), true);
    assert.equal(point_in_rect(rect, [40, 20]), false);
    assert.equal(point_in_rect(rect, [10, 60]), false);
    assert.equal(point_in_rect(null, [10, 20]), false);
});

test("projectile hover and click handling do not throw on the shim rect", () => {
    const rounds = load_projectiles();
    const tool = new ProjectileReview(rounds, true);
    tool.plot_only(rounds[0]["name"]);
    tool.render();
    assert.ok(tool.plot_box);
    const pos = [tool.plot_box.centerx, tool.plot_box.centery];
    assert.doesNotThrow(() => {
        tool.handle_event({ type: pygame.MOUSEMOTION, pos: pos });
    });
    assert.notEqual(tool.hover_distance, null);
    assert.doesNotThrow(() => {
        tool.handle_event({ type: pygame.MOUSEBUTTONDOWN, button: 1, pos: pos });
    });
    pygame.key.set_repeat(0);
});

test("squad click handling does not throw on the shim rect", () => {
    const squads = load_squads();
    const tool = new SquadReview(squads, true);
    tool.render();
    assert.ok(tool.hot.length > 0);
    const rect = tool.hot[0][0];
    const pos = [rect.x + 2, rect.y + 2];
    assert.doesNotThrow(() => {
        tool.handle_event({ type: pygame.MOUSEBUTTONDOWN, button: 1, pos: pos });
    });
    pygame.key.set_repeat(0);
});

test("squad and projectile edits undo back to the loaded row", () => {
    const squads = load_squads();
    const squad = new SquadReview(squads, false);
    const squad_name = squad.rows[0]["name"];
    const original_cost = squad.rows[0]["cost"];
    squad.set_field(squad_name, "cost", original_cost + 3);
    const squad_changes = squad.pending_changes();
    assert.equal(squad_changes.length, 1);
    assert.equal(squad_changes[0].field, "cost");
    squad.undo_change(squad_changes[0].id);
    assert.equal(squad.by_name[squad_name]["cost"], original_cost);
    squad.set_field(squad_name, "chance_1944", 1);
    squad.set_field(squad_name, "chance_1945", 2);
    assert.equal(squad.pending_changes().length, 2);
    squad.undo_all();
    assert.equal(squad.pending_changes().length, 0);

    const rounds = load_projectiles();
    const review = new ProjectileReview(rounds, false);
    const round_name = rounds[0]["name"];
    const original_pen = rounds[0]["0"];
    review.set_field(round_name, "0", original_pen + 4);
    const round_changes = review.pending_changes();
    assert.equal(round_changes.length, 1);
    review.undo_all();
    assert.equal(review.by_name[round_name]["0"], original_pen);
    assert.equal(review.pending_changes().length, 0);
});

test("game_data patcher rewrites one named row and leaves the rest", () => {
    const source = fs.readFileSync(path.join(".", "code", "data", "game_data.ts"), "utf8");
    const found = find_table_row(source, "squad_data", "German 1944 Rifle");
    assert.ok(found);
    const next = Object.assign({}, found.row, { cost: found.row.cost + 1 });
    const patched = replace_table_row(source, "squad_data", "German 1944 Rifle", next);
    const patched_row = find_table_row(patched, "squad_data", "German 1944 Rifle");
    assert.equal(patched_row.row.cost, found.row.cost + 1);
    const other = find_table_row(patched, "squad_data", "Soviet 1944 Rifle");
    const other_before = find_table_row(source, "squad_data", "Soviet 1944 Rifle");
    assert.equal(other.line, other_before.line);

    const round = find_table_row(source, "projectile_data", "9mm_124");
    const round_next = Object.assign({}, round.row, { notes: "studio patch" });
    const patch = apply_row_updates(source, "projectile_data", [{
        original_name: "9mm_124",
        fields: { notes: "studio patch" },
    }]);
    assert.equal(patch.new_text.indexOf("studio patch") !== -1, true);
    const changed = patch.diff.filter((line) => line.kind !== "equal");
    assert.equal(changed.length, 2);
    assert.equal(patched_row.line.indexOf(found.row.members) !== -1, true);
    assert.equal(patched_row.row.members, found.row.members);
});

test("untouched and single-field game_data rows keep the original line text", () => {
    const source = fs.readFileSync(path.join(".", "code", "data", "game_data.ts"), "utf8");
    const tables = [
        ["squad_data", "cost"],
        ["projectile_data", "notes"],
    ];
    for (let t = 0; t < tables.length; t++) {
        const table = tables[t][0];
        const field = tables[t][1];
        const rows = table_row_lines(source, table);
        assert.ok(rows.length > 0);
        for (let i = 0; i < rows.length; i++) {
            const line = rows[i].line;
            assert.equal(rewrite_row_fields(line, {}), line);
            const next_value = field === "cost" ? rows[i].row.cost + 1 : String(rows[i].row.notes) + " x";
            const edited = rewrite_row_fields(line, { [field]: next_value });
            const reverted = rewrite_row_fields(edited, { [field]: rows[i].row[field] });
            assert.equal(reverted, line);
            const parsed = find_table_row(
                source.replace(line, edited),
                table,
                field === "notes" ? rows[i].row.name : rows[i].row.name,
            );
            assert.ok(parsed);
            const keys = Object.keys(rows[i].row);
            for (let k = 0; k < keys.length; k++) {
                if (keys[k] === field) {
                    continue;
                }
                assert.equal(parsed.row[keys[k]], rows[i].row[keys[k]]);
            }
        }
    }
    const compact = find_table_row(source, "projectile_data", "M81A1_40");
    assert.ok(compact);
    assert.equal(compact.line.indexOf("\"0\":69") !== -1, true);
    const compact_edit = rewrite_row_fields(compact.line, { notes: compact.row.notes });
    assert.equal(compact_edit, compact.line);
    const compact_changed = rewrite_row_fields(compact.line, { velocity: compact.row.velocity + 1 });
    assert.equal(compact_changed.indexOf("\"0\":69") !== -1, true);
});

test("duplicate or empty names are rejected and pending changes stay keyed by the loaded name", () => {
    const squads = load_squads();
    const squad = new SquadReview(squads, false);
    const first = squad.rows[0]["name"];
    const second = squad.rows[1]["name"];
    squad.show_only(first);
    assert.equal(squad.set_field(first, "name", ""), false);
    assert.equal(squad.set_field(first, "name", second), false);
    assert.equal(squad.by_name[first]["name"], first);
    assert.equal(squad.pending_changes().length, 0);
    assert.equal(squad.set_field(first, "name", first + " renamed"), true);
    const changes = squad.pending_changes();
    assert.equal(changes.length, 1);
    assert.equal(changes[0].row_name, first);
    squad.undo_all();
    assert.equal(squad.by_name[first]["name"], first);
    assert.equal(squad.focus_name, first);

    const rounds = load_projectiles();
    const review = new ProjectileReview(rounds, false);
    const a = rounds[0]["name"];
    const b = rounds[1]["name"];
    review.plot_only(a);
    assert.equal(review.set_field(a, "name", ""), false);
    assert.equal(review.set_field(a, "name", b), false);
    assert.equal(review.set_field(a, "name", a + "_x"), true);
    assert.equal(review.pending_changes()[0].row_name, a);
    review.undo_all();
    assert.equal(review.focus_name, a);
    assert.equal(review.plotted.indexOf(a) !== -1, true);
    review.set_field(a, "name", "");
    review.undo_all();
    review.plot_toggle(b);
    assert.doesNotThrow(() => {
        review.studio = true;
        review.render();
    });
});

test("empty number input is rejected and the previous value stays", () => {
    const squad = new SquadReview(load_squads(), false);
    const name = squad.rows[0]["name"];
    const cost = squad.rows[0]["cost"];
    assert.equal(squad.set_field(name, "cost", ""), false);
    assert.equal(squad.by_name[name]["cost"], cost);
    const review = new ProjectileReview(load_projectiles(), false);
    const round = review.rows[0]["name"];
    const pen = review.rows[0]["0"];
    assert.equal(review.set_field(round, "0", ""), false);
    assert.equal(review.by_name[round]["0"], pen);
});

test("save conflict check refuses a disk row that no longer matches the baseline", () => {
    const source = fs.readFileSync(path.join(".", "code", "data", "game_data.ts"), "utf8");
    const found = find_table_row(source, "squad_data", "German 1944 Rifle");
    const baseline = Object.assign({}, found.row);
    const newer = rewrite_row_fields(found.line, { cost: found.row.cost + 5 });
    const disk = source.replace(found.line, newer);
    const conflicts = baseline_conflicts(disk, "squad_data", [{
        original_name: "German 1944 Rifle",
        fields: { cost: found.row.cost + 1 },
        baseline: baseline,
    }], SQUAD_FIELDS);
    assert.equal(conflicts.length, 1);
    void PROJECTILE_FIELDS;
});

test("handler errors stay on the tool instead of throwing out of report_error", () => {
    const squads = load_squads();
    const tool = new SquadReview(squads, false);
    tool.report_error(new Error("boom"));
    const logged = tool.activity_log.length;
    tool.report_error(new Error("boom"));
    assert.equal(tool.last_error.indexOf("boom") !== -1, true);
    assert.equal(tool.activity_log.length, logged);
    tool.clear_tool_error();
    assert.equal(tool.last_error, "");
});
