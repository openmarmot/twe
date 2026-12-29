/**
 * Projectile studio plotting: plain click toggles a round on the chart,
 * inspector focus follows add/remove, filters keep plotted rounds, and
 * pending edits survive toggling.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";

import * as log from "../code/engine/log.js";
import {
    ProjectileReview,
    load_projectiles,
} from "../code/tools/projectile_data_tool.js";
import { SquadReview, load_squads } from "../code/tools/squad_data_tool.js";
import { pygame } from "../code/ts_compat/tools_pygame.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function named_rounds(count: number): string[] {
    const rounds = load_projectiles();
    const names = [];
    for (let i = 0; i < rounds.length && names.length < count; i++) {
        names.push(rounds[i]["name"]);
    }
    return names;
}

test("plain plot_toggle adds a round, focuses it, and a second toggle removes it", () => {
    const names = named_rounds(3);
    const review = new ProjectileReview(load_projectiles(), false);
    review.plot_toggle(names[0]);
    review.plot_toggle(names[1]);
    review.plot_toggle(names[2]);
    assert.deepEqual(review.plotted, [names[0], names[1], names[2]]);
    assert.equal(review.focus_name, names[2]);
    assert.ok(review.color_for(names[0]));
    assert.ok(review.color_for(names[1]));
    assert.ok(review.color_for(names[2]));

    review.plot_toggle(names[2]);
    assert.deepEqual(review.plotted, [names[0], names[1]]);
    assert.equal(review.focus_name, names[1]);

    review.plot_toggle(names[0]);
    assert.deepEqual(review.plotted, [names[1]]);
    assert.equal(review.focus_name, names[1]);

    review.plot_toggle(names[1]);
    assert.deepEqual(review.plotted, []);
    assert.equal(review.focus_name, null);
});

test("inspect_round focuses a plotted round without removing it", () => {
    const names = named_rounds(2);
    const review = new ProjectileReview(load_projectiles(), false);
    review.plot_toggle(names[0]);
    review.plot_toggle(names[1]);
    review.inspect_round(names[0]);
    assert.deepEqual(review.plotted, [names[0], names[1]]);
    assert.equal(review.focus_name, names[0]);
});

test("chart legend click inspects a plotted round without unplotting it", () => {
    const names = named_rounds(2);
    const review = new ProjectileReview(load_projectiles(), false);
    review.studio = true;
    review.plot_toggle(names[0]);
    review.plot_toggle(names[1]);
    review.render();
    let chip = null;
    for (let i = 0; i < review.hot.length; i++) {
        if (review.hot[i][1] === "focus" && review.hot[i][2] === names[0]) {
            chip = review.hot[i][0];
            break;
        }
    }
    assert.ok(chip);
    review.handle_click([chip.x + 2, chip.y + 2], false);
    assert.equal(review.focus_name, names[0]);
    assert.deepEqual(review.plotted, [names[0], names[1]]);
    pygame.key.set_repeat(0);
});

test("filtering or searching the list does not drop plotted rounds", () => {
    const review = new ProjectileReview(load_projectiles(), false);
    const cannon = [];
    for (let i = 0; i < review.rows.length && cannon.length < 2; i++) {
        if (review.rows[i]["diameter_value"] >= 20) {
            cannon.push(review.rows[i]["name"]);
        }
    }
    review.plot_toggle(cannon[0]);
    review.plot_toggle(cannon[1]);
    review.filter_text = "9mm";
    review.filter_size = "small";
    const shown = review.filtered_rows().map((row) => row["name"]);
    assert.equal(shown.indexOf(cannon[0]), -1);
    assert.equal(shown.indexOf(cannon[1]), -1);
    assert.deepEqual(review.plotted, [cannon[0], cannon[1]]);
    assert.equal(review.focus_name, cannon[1]);
});

test("plot shown still plots the visible rounds and clear plotted removes them", () => {
    const review = new ProjectileReview(load_projectiles(), false);
    review.filter_text = "7.92";
    review.plot_visible();
    assert.ok(review.plotted.length > 1);
    assert.equal(review.focus_name, review.plotted[0]);
    const kept = review.plotted.slice();
    review.plot_clear();
    assert.deepEqual(review.plotted, []);
    assert.equal(review.focus_name, null);
    review.plot_visible();
    assert.deepEqual(review.plotted, kept);
});

test("object deep-link plot_only still plots a single named round", () => {
    const review = new ProjectileReview(load_projectiles(), false);
    assert.ok(review.by_name["PzGr39_75_L48"]);
    review.plot_only("PzGr39_75_L48");
    assert.deepEqual(review.plotted, ["PzGr39_75_L48"]);
    assert.equal(review.focus_name, "PzGr39_75_L48");
});

test("pending edits and undo keep working while rounds are toggled", () => {
    const names = named_rounds(3);
    const review = new ProjectileReview(load_projectiles(), false);
    const original = review.by_name[names[0]]["0"];
    review.plot_toggle(names[0]);
    assert.equal(review.set_field(names[0], "0", original + 7), true);
    review.plot_toggle(names[1]);
    review.plot_toggle(names[2]);
    review.plot_toggle(names[1]);
    assert.equal(review.pending_changes().length, 1);
    assert.equal(review.by_name[names[0]]["0"], original + 7);
    assert.equal(review.plotted.indexOf(names[0]) !== -1, true);
    assert.equal(review.plotted.indexOf(names[2]) !== -1, true);
    review.undo_all();
    assert.equal(review.by_name[names[0]]["0"], original);
    assert.equal(review.pending_changes().length, 0);
    assert.equal(review.plotted.indexOf(names[0]) !== -1, true);
    assert.equal(review.plotted.indexOf(names[2]) !== -1, true);
});

test("plotted round colors stay stable after remove, rename, and undo", () => {
    const names = named_rounds(4);
    const review = new ProjectileReview(load_projectiles(), false);
    review.plot_toggle(names[0]);
    review.plot_toggle(names[1]);
    review.plot_toggle(names[2]);
    const color0 = review.color_for(names[0]).slice();
    const color1 = review.color_for(names[1]).slice();
    const color2 = review.color_for(names[2]).slice();
    review.plot_toggle(names[1]);
    assert.deepEqual(review.color_for(names[0]), color0);
    assert.deepEqual(review.color_for(names[2]), color2);
    assert.equal(review.color_for(names[1]), null);
    review.plot_toggle(names[3]);
    assert.deepEqual(review.color_for(names[0]), color0);
    assert.deepEqual(review.color_for(names[2]), color2);
    assert.deepEqual(review.color_for(names[3]), color1);

    assert.equal(review.set_field(names[0], "name", names[0] + "_renamed"), true);
    assert.deepEqual(review.color_for(names[0] + "_renamed"), color0);
    assert.equal(review.plotted.indexOf(names[0] + "_renamed") !== -1, true);
    review.undo_all();
    assert.equal(review.by_name[names[0]]["name"], names[0]);
    assert.deepEqual(review.color_for(names[0]), color0);
    assert.deepEqual(review.color_for(names[2]), color2);
    assert.deepEqual(review.color_for(names[3]), color1);
});

test("studio plot colors lift dark palette entries and list text stays readable", () => {
    const names = named_rounds(12);
    const review = new ProjectileReview(load_projectiles(), false);
    review.studio = true;
    for (let i = 0; i < names.length; i++) {
        review.plot_toggle(names[i]);
    }
    const gray = review.color_for(names[9]);
    assert.ok(Math.max(gray[0], gray[1], gray[2]) >= 170);
    const studio = fs.readFileSync(path.join(".", "code", "tools", "projectile_data_studio.ts"), "utf8");
    assert.equal(studio.indexOf("name_span.style.color") === -1, true);
    assert.equal(studio.indexOf("name_cell.style.color") === -1, true);
    assert.equal(studio.indexOf("Remove from plot") !== -1, true);
    assert.equal(studio.indexOf("chip-remove") !== -1, true);
});

test("projectile studio list clicks toggle plotting and squad studio still uses shift-click", () => {
    const projectile_studio = fs.readFileSync(path.join(".", "code", "tools", "projectile_data_studio.ts"), "utf8");
    const squad_studio = fs.readFileSync(path.join(".", "code", "tools", "squad_data_studio.ts"), "utf8");
    assert.equal(projectile_studio.indexOf("ev.shiftKey") === -1, true);
    assert.equal(projectile_studio.indexOf("tool.plot_only") === -1, true);
    assert.equal(projectile_studio.indexOf("tool.plot_toggle(row[\"name\"])") !== -1, true);
    assert.equal(projectile_studio.indexOf("tool.inspect_round(row[\"name\"])") !== -1, true);
    assert.equal(projectile_studio.indexOf("Clear plotted") !== -1, true);
    assert.equal(squad_studio.indexOf("ev.shiftKey || ev.ctrlKey || ev.metaKey") !== -1, true);
    assert.equal(squad_studio.indexOf("tool.show_only(row[\"key\"])") !== -1, true);

    const squad = new SquadReview(load_squads(), false);
    const first = squad.rows[0]["key"];
    const second = squad.rows[1]["key"];
    squad.show_only(first);
    squad.show_toggle(second);
    assert.equal(squad.compared.indexOf(first) !== -1, true);
    assert.equal(squad.compared.indexOf(second) !== -1, true);
});
