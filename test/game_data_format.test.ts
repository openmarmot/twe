/**
 * game_data.ts tables stay one row per line.
 *
 * Each names, projectile_data, squad_data, and scenario_data row is a
 * single indented object line. Giant minified table lines would hide
 * one-row edits in GitHub diffs. The imported tables stay intact.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";

import {
    names,
    projectile_data,
    scenario_data,
    squad_data,
} from "../code/data/game_data.js";

const root = path.resolve(".");
const TABLE_NAMES = ["names", "projectile_data", "squad_data", "scenario_data"];
const MAX_LINE = 2000;

function read_game_data_source(): string {
    return fs.readFileSync(path.join(root, "code", "data", "game_data.ts"), "utf8");
}

function parse_source_tables(source: string): Record<string, any[]> {
    const tables: Record<string, any[]> = {};
    const lines = source.split(/\r?\n/);
    let current: string | null = null;
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const open = /^export const (\w+) = \[$/.exec(line);
        if (open) {
            current = open[1];
            tables[current] = [];
            continue;
        }
        if (current === null) {
            continue;
        }
        if (line.startsWith("]")) {
            current = null;
            continue;
        }
        assert.equal(
            line.startsWith("    {") && (line.endsWith("},") || line.endsWith("}")),
            true,
            "game_data.ts:" + (i + 1) + " is not a single table row"
        );
        const row_text = line.endsWith(",") ? line.slice(4, -1) : line.slice(4);
        tables[current].push(JSON.parse(row_text));
    }
    return tables;
}

test("game_data.ts keeps one table row per line", () => {
    const source = read_game_data_source();
    const lines = source.split(/\r?\n/);

    for (let i = 0; i < lines.length; i++) {
        assert.ok(
            lines[i].length <= MAX_LINE,
            "game_data.ts:" + (i + 1) + " is " + lines[i].length + " chars"
        );
        assert.equal(
            /^export const \w+ = \[\{/.test(lines[i]),
            false,
            "game_data.ts:" + (i + 1) + " starts a minified table"
        );
    }

    for (const name of TABLE_NAMES) {
        assert.match(source, new RegExp("^export const " + name + " = \\[$", "m"));
    }

    const parsed = parse_source_tables(source);
    assert.deepEqual(Object.keys(parsed), TABLE_NAMES);
    assert.deepEqual(parsed.names, names);
    assert.deepEqual(parsed.projectile_data, projectile_data);
    assert.deepEqual(parsed.squad_data, squad_data);
    assert.deepEqual(parsed.scenario_data, scenario_data);

    assert.ok(names.length > 0);
    assert.equal(names[0].name, "Müller");
    assert.ok(projectile_data.length > 0);
    assert.equal(projectile_data[0].name, "9mm_124");
    assert.ok(squad_data.length > 0);
    assert.equal(squad_data[0].name, "Soviet 1943 Rifle");
    assert.ok(scenario_data.length > 0);
    assert.equal(scenario_data[0].name, "Meeting Engagement");
});
