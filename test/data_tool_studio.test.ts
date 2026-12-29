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
    format_row_line,
    replace_table_row,
} from "../code/tools/game_data_patcher.js";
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
    assert.equal(typeof (rect as any).collidepoint, "undefined");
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
        row: round_next,
    }]);
    assert.equal(patch.new_text.indexOf("studio patch") !== -1, true);
    const changed = patch.diff.filter((line) => line.kind !== "equal");
    assert.equal(changed.length, 2);
    const line = format_row_line(round_next, Object.keys(round.row), true);
    assert.equal(line.startsWith("    {"), true);
    assert.equal(line.endsWith(","), true);
});

test("handler errors stay on the tool instead of throwing out of report_error", () => {
    const squads = load_squads();
    const tool = new SquadReview(squads, false);
    tool.report_error(new Error("boom"));
    assert.equal(tool.last_error.indexOf("boom") !== -1, true);
    assert.equal(tool.activity_log[tool.activity_log.length - 1].indexOf("boom") !== -1, true);
});
