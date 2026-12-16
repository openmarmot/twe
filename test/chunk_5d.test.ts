/**
 * Parity for chunk 5D. test/generate_chunk_5d_fixtures.py runs the Python
 * tools (pygame stubbed) and writes test/fixtures/chunk_5d.json.
 */

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { main as query_check_main } from "../code/data/query_check.js";
import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import * as log from "../code/engine/log.js";
import {
    ImageObject,
    ImageTool,
    resolve_object_type,
} from "../code/tools/image_tool.js";
import {
    ProjectileReview,
    axis_max,
    curve_flags,
    fit_text as projectile_fit_text,
    format_diameter,
    heat_color,
    load_projectiles,
    series_end,
    y_tick_step,
} from "../code/tools/projectile_data_tool.js";
import {
    blank_object,
    camo_base_name,
    category_for_type,
    chance_color,
    chance_value,
    classify_object,
    fit_text,
    gear_text,
    load_squads,
    looks_like_display_name,
    member_difference,
    member_groups,
    parse_count_list,
    prettify_identity,
    readable_ink,
    return_display_name,
    same_piece,
    spawn_identities,
    split_members,
    SquadReview,
    wrap_text,
} from "../code/tools/squad_data_tool.js";
import { pygame } from "../code/ts_compat/tools_pygame.js";
import * as sqlite3 from "../code/ts_compat/tools_db.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

const fixture = JSON.parse(fs.readFileSync("test/fixtures/chunk_5d.json", "utf8"));
const DB = "code/data/data.sqlite";

function near(actual: number, expected: number): boolean {
    if (Object.is(actual, expected)) {
        return true;
    }
    if (Number.isNaN(actual) && Number.isNaN(expected)) {
        return true;
    }
    const diff = Math.abs(actual - expected);
    const scale = Math.max(Math.abs(actual), Math.abs(expected), 1);
    return diff <= 1e-6 || diff <= 1e-9 * scale;
}

function deepEqual(actual: any, expected: any, pathName: string): void {
    if (typeof expected === "number" || typeof actual === "number") {
        assert.equal(typeof actual, "number", pathName);
        assert.ok(near(actual, expected), pathName + " " + actual + " vs " + expected);
        return;
    }
    if (typeof expected === "boolean" || typeof expected === "string" || expected === null) {
        assert.equal(actual, expected, pathName);
        return;
    }
    if (!Array.isArray(expected) && expected !== null && typeof expected === "object") {
        const actualKeys = Object.keys(actual).sort();
        const expectedKeys = Object.keys(expected).sort();
        assert.deepEqual(actualKeys, expectedKeys, pathName + " keys");
        for (const key of expectedKeys) {
            deepEqual(actual[key], expected[key], pathName + "." + key);
        }
        return;
    }
    assert.ok(Array.isArray(expected), pathName);
    assert.ok(Array.isArray(actual), pathName);
    assert.equal(actual.length, expected.length, pathName + " length");
    for (let i = 0; i < expected.length; i++) {
        deepEqual(actual[i], expected[i], pathName + "[" + i + "]");
    }
}

function capture(fn: () => void): string[] {
    const lines: string[] = [];
    const orig = console.log;
    console.log = (...args: any[]) => {
        lines.push(args.map((arg) => String(arg)).join(" "));
    };
    try {
        fn();
    } finally {
        console.log = orig;
    }
    return lines;
}

function expectExit(fn: () => void): { code: number, lines: string[] } {
    const lines: string[] = [];
    const origLog = console.log;
    const origExit = process.exit;
    console.log = (...args: any[]) => {
        lines.push(args.map((arg) => String(arg)).join(" "));
    };
    let code = 0;
    process.exit = ((status?: number) => {
        code = status === undefined ? 0 : status;
        throw new Error("exit");
    }) as any;
    try {
        fn();
    } catch (err) {
        if (!(err instanceof Error) || err.message !== "exit") {
            throw err;
        }
    } finally {
        console.log = origLog;
        process.exit = origExit;
    }
    return { code: code, lines: lines };
}

function copyDb(): string {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "twe5d-"));
    const dest = path.join(folder, "data.sqlite");
    fs.copyFileSync(DB, dest);
    return dest;
}

function countName(dbPath: string, name: string): number {
    const connection = sqlite3.connect(dbPath);
    const rows = sqlite3.query(connection, "SELECT COUNT(*) FROM names WHERE name=?", [name]);
    const count = rows[0][0];
    connection.close();
    return count;
}

function penOf(dbPath: string, name: string): number {
    const connection = sqlite3.connect(dbPath);
    const rows = connection.query('SELECT "0" FROM projectile_data WHERE name=?', [name]);
    const value = rows[0][0];
    connection.close();
    return value;
}

// Python calls Surface(...) with no `new`. The shim should accept that.
function makeSurface(size: number[]): any {
    const surface: any = {
        size: [size[0], size[1]],
        convert(): any {
            return surface;
        },
        convert_alpha(): any {
            return surface;
        },
        fill(_color: any): void {
        },
        get_size(): number[] {
            return surface.size;
        },
        get_rect(): any {
            return { width: surface.size[0], height: surface.size[1] };
        },
    };
    return surface;
}

function pngSize(filePath: string): number[] {
    const header = fs.readFileSync(filePath).subarray(0, 24);
    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    if (!header.subarray(0, 8).equals(sig)) {
        return [0, 0];
    }
    return [header.readUInt32BE(16), header.readUInt32BE(20)];
}

class Vec2 {
    x: number;
    y: number;
    constructor(x: any, y?: number) {
        if (y === undefined) {
            this.x = Number(x[0]);
            this.y = Number(x[1]);
        } else {
            this.x = Number(x);
            this.y = Number(y);
        }
    }
    rotate(angle: number): Vec2 {
        const rad = angle * (Math.PI / 180);
        const cosA = Math.cos(rad);
        const sinA = Math.sin(rad);
        return new Vec2(this.x * cosA - this.y * sinA, this.x * sinA + this.y * cosA);
    }
}

function installPygame(): void {
    pygame.init = () => null;
    pygame.DOUBLEBUF = 1073741824;
    pygame.SRCALPHA = 65536;
    pygame.surface = { Surface: makeSurface };
    pygame.Surface = makeSurface;
    pygame.key = {
        set_repeat: () => null,
        get_mods: () => 0,
        get_pressed: () => ({}),
    };
    pygame.display = {
        set_mode: (...args: any[]) => makeSurface(args[0]),
        set_caption: () => null,
    };
    pygame.time = { Clock: () => ({ tick: () => 16 }) };
    pygame.font = { get_default_font: () => "freesansbold.ttf" };
    pygame.freetype = {
        init: () => null,
        SysFont: () => ({ get_rect: (text: string) => ({ width: text.length * 7, height: 14 }) }),
    };
    pygame.image = {
        load: (filePath: string) => makeSurface(pngSize(filePath)),
    };
    pygame.math = { Vector2: Vec2 };
}

class MeasureFont {
    get_rect(text: string): any {
        return { width: text.length * 7, height: 14 };
    }
}

test("squad pure helpers match Python", () => {
    const pure = fixture.pure;
    for (const identity of Object.keys(pure.prettify_identity)) {
        assert.equal(prettify_identity(identity), pure.prettify_identity[identity], identity);
    }
    for (const squadName of Object.keys(pure.camo_base_name)) {
        assert.equal(camo_base_name(squadName), pure.camo_base_name[squadName], squadName);
    }
    for (const unitType of Object.keys(pure.category_for_type)) {
        assert.equal(category_for_type(unitType), pure.category_for_type[unitType], unitType);
    }
    for (const row of pure.parse_count_list) {
        assert.deepEqual(parse_count_list(row.in), row.out);
    }
    for (const row of pure.split_members) {
        assert.deepEqual(split_members(row.in), row.out);
    }
    for (const key of Object.keys(pure.looks_like_display_name)) {
        const text = key === "null" ? null : key;
        assert.equal(looks_like_display_name(text), pure.looks_like_display_name[key], key);
    }
    assert.deepEqual(spawn_identities(pure.bodies.spawn), pure.spawn_identities);
    assert.equal(return_display_name(pure.bodies.return), pure.return_display_name);

    const index: any = {
        german_kar98k: {
            identity: "german_kar98k",
            file: "object_defs/humans/german/heer/german_kar98k.py",
            literal_name: "Kar98k",
            return_name: null,
            parent: null,
            skin_of: "",
            spawns: ["kar98k"],
            loadouts: ["kar98k"],
            pistol: false,
            alternatives: false,
            flags: ["is_human"],
            display: "Kar98k",
            kind: "soldier",
            gear: "",
        },
        kar98k: {
            identity: "kar98k",
            file: "object_defs/weapons/guns/kar98k.py",
            literal_name: "kar98k",
            return_name: null,
            parent: null,
            skin_of: "",
            spawns: [],
            loadouts: [],
            pistol: false,
            alternatives: false,
            flags: [],
            display: "kar98k",
            kind: "weapon",
            gear: "",
        },
        german_afv_crew_expert: {
            identity: "german_afv_crew_expert",
            file: "object_defs/humans/german/heer/german_afv_crew_expert.py",
            literal_name: null,
            return_name: null,
            parent: null,
            skin_of: "",
            spawns: [],
            loadouts: ["stg44", "mp40"],
            pistol: true,
            alternatives: true,
            flags: ["is_human"],
            display: "afv crew expert",
            kind: "soldier",
            gear: "",
        },
        hull: {
            identity: "hull",
            file: "object_defs/vehicles/german/german_panzer_iv/german_panzer_iv_ausf_g.py",
            literal_name: null,
            return_name: "Panzer IV G",
            parent: "soviet_t34",
            skin_of: "soviet_t34",
            spawns: ["soviet_t34", "hull"],
            loadouts: [],
            pistol: false,
            alternatives: false,
            flags: ["is_vehicle"],
            display: null,
            kind: "other",
            gear: "",
        },
        soviet_t34: {
            identity: "soviet_t34",
            file: "object_defs/vehicles/soviet/soviet_t34_76/soviet_t34_76_model_1943.py",
            literal_name: "T-34",
            return_name: null,
            parent: null,
            skin_of: "",
            spawns: [],
            loadouts: [],
            pistol: false,
            alternatives: false,
            flags: ["is_vehicle"],
            display: "T-34",
            kind: "vehicle",
            gear: "",
        },
    };
    assert.equal(gear_text(index.german_kar98k, index), pure.gear_text.german_kar98k);
    assert.equal(gear_text(index.german_afv_crew_expert, index), pure.gear_text.german_afv_crew_expert);
    assert.equal(gear_text(index.hull, index), pure.gear_text.hull);
    assert.equal(classify_object(index.german_kar98k), pure.classify.soldier);
    assert.equal(classify_object(index.kar98k), pure.classify.weapon);
    assert.equal(classify_object(index.soviet_t34), pure.classify.vehicle);
    assert.equal(classify_object({
        file: "object_defs/weapons/magazines/kar98k_magazine.py",
        flags: [],
    }), pure.classify.magazine);
    deepEqual(
        member_groups(["german_kar98k", "german_kar98k", "missing_one", "soviet_t34"], index),
        pure.member_groups,
        "member_groups",
    );
    assert.equal(blank_object("missing_one").kind, "missing");
    assert.equal(same_piece("hull", "hull", index), pure.same_piece.same);
    assert.equal(same_piece("hull", "soviet_t34", index), pure.same_piece.skin);
    assert.equal(same_piece("german_kar98k", "soviet_t34", index), pure.same_piece.other);
    deepEqual(member_difference(["a", "b"], ["b", "a"], index), pure.member_difference.same, "diff same");
    deepEqual(member_difference(["a", "b"], ["a", "b"], index), pure.member_difference.order, "diff order");
    deepEqual(member_difference(["hull"], ["soviet_t34"], index), pure.member_difference.skin, "diff skin");
    deepEqual(member_difference(["german_kar98k", "extra"], ["german_kar98k"], index), pure.member_difference.real, "diff real");
    assert.equal(chance_value({ chance_1944: 40 }, "chance_1944"), pure.chance_value.int);
    assert.equal(chance_value({}, "chance_1944"), pure.chance_value.missing);
    assert.equal(chance_value({ chance_1944: null }, "chance_1944"), pure.chance_value.none);
    assert.equal(chance_value({ chance_1944: "nope" }, "chance_1944"), pure.chance_value.text);
    assert.equal(chance_value({ chance_1944: 0 }, "chance_1944"), pure.chance_value.zero);
    for (const key of Object.keys(pure.chance_color)) {
        const value = key === "null" ? null : Number(key);
        assert.deepEqual(chance_color(value), pure.chance_color[key], "chance " + key);
    }
    assert.deepEqual(readable_ink([232, 230, 224]), pure.readable_ink.pale);
    assert.deepEqual(readable_ink([36, 72, 112]), pure.readable_ink.deep);
    const font = new MeasureFont();
    assert.equal(fit_text(font, "kar98k", 200), pure.fit_text.short);
    assert.equal(fit_text(font, "german_panzerjager_tiger_p_elefant", 40), pure.fit_text.long);
    assert.equal(fit_text(font, null, 40), pure.fit_text.none);
    assert.equal(fit_text(font, "", 40), pure.fit_text.empty);
    assert.deepEqual(wrap_text(font, "alpha beta gamma delta epsilon zeta eta", 50), pure.wrap_text);
});

test("projectile curve helpers match Python", () => {
    const logic = fixture.logic;
    for (const key of Object.keys(logic.diameter)) {
        assert.equal(format_diameter(Number(key)), logic.diameter[key], key);
    }
    for (const key of Object.keys(logic.heat)) {
        const value = key === "null" ? null : Number(key);
        assert.deepEqual(heat_color(value), logic.heat[key], "heat " + key);
    }
    for (const key of Object.keys(logic.axis)) {
        const peak = Number(key);
        assert.equal(axis_max(peak), logic.axis[key].max, "axis " + key);
        assert.equal(y_tick_step(axis_max(peak)), logic.axis[key].step, "step " + key);
    }
    assert.equal(series_end([0, 0, 0]), logic.series_end.zeros);
    assert.equal(series_end([10, 5, 0, 0]), logic.series_end.drop);
    assert.equal(series_end([10, 5, 1]), logic.series_end.hold);
    const font = new MeasureFont();
    assert.equal(projectile_fit_text(font, "abc", 100).length > 0, true);
});

test("load_projectiles and load_squads match Python on a database copy", () => {
    const dbPath = copyDb();
    try {
        const projectileLines = capture(() => {
            const rows = load_projectiles(dbPath);
            deepEqual(rows, fixture.projectiles, "projectiles");
        });
        assert.deepEqual(projectileLines, fixture.projectile_log);
        const squadLines = capture(() => {
            const rows = load_squads(dbPath);
            deepEqual(rows, fixture.squads, "squads");
        });
        assert.deepEqual(squadLines, fixture.squad_log);
    } finally {
        fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
    }
});

test("missing database exits the same way", () => {
    const missing = path.resolve("no-such-data.sqlite");
    const projectileExit = expectExit(() => {
        load_projectiles(missing);
    });
    assert.equal(projectileExit.code, fixture.missing.projectile.code);
    assert.deepEqual(projectileExit.lines, fixture.missing.projectile.lines);
    const squadExit = expectExit(() => {
        load_squads(missing);
    });
    assert.equal(squadExit.code, fixture.missing.squad.code);
    assert.deepEqual(squadExit.lines, fixture.missing.squad.lines);
});

test("projectile and squad review state matches Python", () => {
    const projectiles = fixture.projectiles;
    const review: any = Object.create(ProjectileReview.prototype);
    review.rows = projectiles;
    review.by_name = {};
    for (const row of projectiles) {
        review.by_name[row.name] = row;
    }
    review.filter_text = "";
    review.filter_use = "all";
    review.filter_size = "all";
    review.mode = "curves";
    review.armor_guides = true;
    review.plotted = [];
    review.focus_name = null;
    review.sort_column = "diameter";
    review.sort_reverse = false;
    review.scroll = 0;
    review.status = "";
    review.hover_distance = null;
    review.plot_box = null;
    review.y_max = null;
    review.hot = [];
    review.quit = false;
    review.filter_text = "7.92";
    assert.deepEqual(review.filtered_rows().map((row: any) => row.name), fixture.logic.filtered_792);
    review.filter_text = "";
    review.filter_size = "cannon";
    review.set_sort("0");
    assert.deepEqual(review.filtered_rows().slice(0, 8).map((row: any) => row.name), fixture.logic.cannon_by_pen0);
    assert.equal(review.sort_reverse, fixture.logic.sort_reverse);
    review.plot_only(projectiles[0].name);
    for (let i = 1; i < 14; i++) {
        review.plot_toggle(projectiles[i].name);
    }
    assert.deepEqual(review.plotted, fixture.logic.plotted);
    assert.equal(review.status, fixture.logic.plot_status);
    review.filter_text = "this-matches-nothing-5d";
    review.plot_visible();
    assert.equal(review.status, fixture.logic.plot_visible_status);
    const box = {
        x: 100, y: 50, width: 500, height: 200, left: 100, right: 600, top: 50, bottom: 250,
        collidepoint: (pos: number[]) => 100 <= pos[0] && pos[0] <= 600 && 50 <= pos[1] && pos[1] <= 250,
    };
    assert.deepEqual(
        [review.hover_column([100, 100]), review.hover_column([350, 100]), review.hover_column([600, 100]), review.hover_column([0, 0])],
        fixture.logic.hover,
    );
    review.plot_box = box;
    assert.equal(review.hover_column([350, 120]), fixture.logic.hover_with_box);
    assert.deepEqual(review.chart_point(box, 250, 1000, 80), fixture.logic.chart_point);
    const flags: any = {};
    for (const row of projectiles) {
        const rowFlags = curve_flags(row);
        if (rowFlags.length) {
            flags[row.name] = rowFlags;
        }
    }
    deepEqual(flags, fixture.logic.flags, "flags");

    const squads = fixture.squads;
    const browser: any = Object.create(SquadReview.prototype);
    browser.rows = squads;
    browser.by_name = {};
    for (const row of squads) {
        browser.by_name[row.key] = row;
    }
    browser.filter_text = "";
    browser.filter_faction = "all";
    browser.filter_category = "all";
    browser.filter_year = "any";
    browser.mode = "roster";
    browser.compared = [];
    browser.focus_name = null;
    browser.sort_column = "name";
    browser.sort_reverse = false;
    browser.scroll = 0;
    browser.status = "";
    browser.hot = [];
    browser.quit = false;
    browser.filter_faction = "german";
    browser.filter_category = "tanks";
    assert.deepEqual(browser.filtered_rows().map((row: any) => row.key), fixture.squad_logic.german_tanks);
    browser.filter_faction = "all";
    browser.filter_category = "all";
    browser.filter_year = "1944";
    browser.set_sort("cost");
    assert.deepEqual(browser.filtered_rows().slice(0, 6).map((row: any) => row.key), fixture.squad_logic.cost_1944_head);
    assert.equal(browser.sort_reverse, fixture.squad_logic.cost_reverse);
    browser.filter_text = "kar98k";
    assert.deepEqual(browser.filtered_rows().map((row: any) => row.key), fixture.squad_logic.search);
    browser.filter_text = "";
    browser.filter_year = "any";
    const visible = browser.filtered_rows();
    for (let i = 0; i < 10 && i < visible.length; i++) {
        browser.show_toggle(visible[i].key);
    }
    assert.deepEqual(browser.compared, fixture.squad_logic.compared);
    assert.equal(browser.status, fixture.squad_logic.compare_status);
});

test("sqlite read and write paths match Python on a database copy", () => {
    const expected = fixture.db_write;
    const dbPath = copyDb();
    try {
        const name = "ZZZ_PORT_5D";
        const updated = name + "_UPD";
        const connection = sqlite3.connect(dbPath);
        connection.execute(
            "INSERT INTO names (ethnicity, name_type, name) VALUES (?,?,?)",
            ["test", "first", name],
        );
        const selfRows = connection.query("SELECT COUNT(*) FROM names WHERE name=?", [name]);
        assert.equal(selfRows[0][0], expected.self_uncommitted);
        assert.equal(countName(dbPath, name), expected.other_uncommitted);
        sqlite3.commit(connection);
        assert.equal(countName(dbPath, name), expected.other_committed);
        connection.execute("UPDATE names SET name=? WHERE name=?", [updated, name]);
        assert.equal(countName(dbPath, updated), expected.other_during_update);
        connection.commit();
        assert.equal(countName(dbPath, updated), expected.other_after_update);
        connection.execute("DELETE FROM names WHERE name=?", [updated]);
        connection.close();
        assert.equal(countName(dbPath, updated), expected.after_rollback_delete);

        const projectile = expected.projectile;
        assert.equal(penOf(dbPath, projectile), expected.pen_original);
        const reader = sqlite3.connect(dbPath);
        reader.row_factory = sqlite3.Row;
        const cursor = reader.cursor();
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table'");
        const tables = [];
        for (const record of cursor.fetchall()) {
            tables.push(record[0]);
        }
        assert.deepEqual(tables, expected.tables);
        cursor.execute('SELECT id, "0", name FROM projectile_data WHERE name=?', [projectile]);
        const named = cursor.fetchone();
        assert.equal(named["id"], expected.row_id);
        assert.equal(named["0"], expected.row_pen_by_name);
        assert.equal(named["name"], expected.row_name);
        const starRows = reader.query("SELECT * FROM projectile_data WHERE name=?", [projectile]);
        assert.equal(starRows[0]["0"], expected.star_pen);
        assert.equal(starRows[0]["id"], expected.star_id);
        reader.close();

        let writer = sqlite3.connect(dbPath);
        writer.execute('UPDATE projectile_data SET "0"=? WHERE name=?', [12345, projectile]);
        assert.equal(writer.query('SELECT "0" FROM projectile_data WHERE name=?', [projectile])[0][0], expected.pen_self);
        assert.equal(penOf(dbPath, projectile), expected.pen_other_uncommitted);
        writer.close();
        assert.equal(penOf(dbPath, projectile), expected.pen_after_rollback);
        writer = sqlite3.connect(dbPath);
        writer.execute('UPDATE projectile_data SET "0"=? WHERE name=?', [12345, projectile]);
        writer.commit();
        writer.close();
        assert.equal(penOf(dbPath, projectile), expected.pen_after_commit);

        const locked = sqlite3.connect(dbPath);
        locked.execute("PRAGMA query_only = ON");
        let raised = false;
        try {
            locked.execute(
                "INSERT INTO names (ethnicity, name_type, name) VALUES (?,?,?)",
                ["test", "first", "ZZZ_PORT_5D_RO"],
            );
        } catch (err) {
            raised = true;
            assert.ok(err instanceof Error);
        }
        locked.close();
        assert.equal(raised, expected.query_only_raises);
    } finally {
        fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
    }
});

test("query_check prints the same projectile dict", () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "twe5d-query-"));
    const dbPath = path.join(folder, "data.sqlite");
    fs.copyFileSync(DB, dbPath);
    try {
        const dict = query_check_main(dbPath);
        const script = path.resolve("ts_build/code/data/query_check.js");
        const ran = spawnSync(process.execPath, [script], { cwd: folder, encoding: "utf8" });
        assert.equal(ran.status, fixture.query_check_code);
        assert.equal(ran.stdout, fixture.query_check_stdout);
        const parsed = JSON.parse(fixture.query_check_stdout.replace(/'/g, '"').replace(/\bNone\b/g, "null").replace(/\bTrue\b/g, "true").replace(/\bFalse\b/g, "false"));
        deepEqual(dict, parsed, "query_check dict");
    } finally {
        fs.rmSync(folder, { recursive: true, force: true });
    }
});

test("image tool file names, registry walk, and rotation math match Python", () => {
    installPygame();
    let tool: ImageTool | null = null;
    const lines = capture(() => {
        tool = new ImageTool([1200, 900]);
    });
    assert.ok(tool !== null);
    const loaded = tool as ImageTool;
    assert.deepEqual(lines, fixture.image.load_log);
    // "1911" is an integer-index key, so a plain object lists it first.
    // The load log above is the walk order. The set of names is the same.
    const actualKeys = Object.keys(loaded.images).slice().sort();
    const expectedKeys = fixture.image.keys.slice().sort();
    assert.deepEqual(actualKeys, expectedKeys);
    assert.equal(loaded.scale, fixture.image.scale);
    assert.equal(loaded.zoom_levels.length, fixture.image.zoom_len);
    assert.equal(loaded.guide_mode, fixture.image.guide_mode);
    assert.deepEqual(loaded.background_color, fixture.image.background);

    const rotations = [];
    for (const row of fixture.image.rotations) {
        rotations.push({
            vector: row.vector,
            angle: row.angle,
            out: loaded.get_vector_rotation(row.vector, row.angle),
        });
    }
    deepEqual(rotations, fixture.image.rotations, "rotations");

    const parent = new ImageObject(["hull"], 90);
    parent.world_coords = [100.0, 50.0];
    parent.rotation_angle = 90;
    loaded.image_objects = [parent];
    loaded.base_object = parent;
    deepEqual(loaded.offset_to_world(parent, [-60.4, 2.8]), fixture.image.offset_to_world, "offset_to_world");
    const child = new ImageObject(["turret"], 0);
    child.offset_parent = parent;
    child.world_coords = loaded.offset_to_world(parent, [-60.4, 2.8]);
    deepEqual(loaded.world_to_offset(child), fixture.image.world_to_offset, "world_to_offset");
    assert.ok(near(loaded.facing(child), fixture.image.facing));
    const pairs = [
        loaded.format_pair([0, 1]),
        loaded.format_pair([-60.4, 2.75]),
        loaded.format_pair([1.25, 1.35]),
    ];
    assert.deepEqual(pairs, fixture.image.format_pair);
    assert.deepEqual(loaded.point_toward([0, 0], [10, 0], 3), fixture.image.point_toward[0]);
    assert.deepEqual(loaded.point_toward([0, 0], [0, 0], 3), fixture.image.point_toward[1]);
    assert.deepEqual(loaded.point_toward([5, 5], [5, 5], 1), fixture.image.point_toward[2]);
    deepEqual([
        loaded.get_distance([0, 0], [3, 4], false),
        loaded.get_distance([0, 0], [3, 4], true),
    ], fixture.image.distance, "distance");
    const used = new Set<string>();
    assert.deepEqual([
        loaded.unique_label("hull", used),
        loaded.unique_label("hull", used),
        loaded.unique_label("hull", used),
    ], fixture.image.labels);
    assert.equal(loaded.crew_image_name("soviet_t34"), fixture.image.crew_image.soviet_t34);
    assert.equal(loaded.crew_image_name("civilian_man"), fixture.image.crew_image.civilian_man);
    assert.equal(loaded.crew_image_name("german_tiger"), fixture.image.crew_image.german_tiger);
    assert.equal(loaded.crew_image_name("camo_soviet_tank"), fixture.image.crew_image.other_soviet_tank);

    const scales = [loaded.scale];
    const adjusts = [loaded.view_adjust];
    for (let i = 0; i < 3; i++) {
        loaded.zoom_in();
        scales.push(loaded.scale);
        adjusts.push(loaded.view_adjust);
    }
    for (let i = 0; i < 5; i++) {
        loaded.zoom_out();
        scales.push(loaded.scale);
        adjusts.push(loaded.view_adjust);
    }
    deepEqual(scales, fixture.image.zoom_scales, "zoom scales");
    deepEqual(adjusts, fixture.image.zoom_adjust, "zoom adjust");

    const wo = new ImageObject(["hull"], 0);
    wo.image_center = [32.0, 32.0];
    wo.image_rotation_offset = [4.0, -2.0];
    wo.image_size = [64, 64];
    loaded.update_image_blit_offset(wo, 2.5, 90);
    deepEqual(wo.image_blit_offset, fixture.image.blit_90, "blit 90");
    loaded.update_image_blit_offset(wo, 1.0, 0);
    deepEqual(wo.image_blit_offset, fixture.image.blit_0, "blit 0");
    wo.image_rotation_offset = [0, 0];
    loaded.update_image_blit_offset(wo, 2.0, 45);
    deepEqual(wo.image_blit_offset, fixture.image.blit_zero_offset, "blit zero");

    loaded.image_objects = [];
    loaded.base_object = null;
    loaded.selected_object = null;
    const base = loaded.add_image_object(["hull"], "base", "hull", [0.0, 0.0], 0, [1, 2]);
    const turret = loaded.add_image_object(
        ["turret"], "turret", "turret", loaded.offset_to_world(base, [10, -4]),
        0, null, base, null, null, [10, -4],
    );
    loaded.place_object(turret, [30.0, 5.0]);
    loaded.sync_attached();
    deepEqual(turret.local_offset, fixture.image.placed_offset, "placed");
    // Python str(round(5.0, 1)) is "5.0". JS has one number type, so a
    // whole float prints as "5". The digits are the same.
    const loosen = (text: string) => text.replace(/(\d)\.0(?!\d)/g, "$1");
    assert.deepEqual(loaded.config_lines(base).map(loosen), fixture.image.config_base.map(loosen));
    assert.deepEqual(loaded.config_lines(turret).map(loosen), fixture.image.config_turret.map(loosen));
    loaded.selected_object = turret;
    loaded.rotate_selected(-90);
    assert.equal(turret.rotation_angle, fixture.image.rotated);
    loaded.selected_object = base;
    loaded.rotate_selected(90);
    assert.equal(base.rotation_angle, fixture.image.base_rotated);
    assert.ok(near(loaded.facing(base), fixture.image.base_facing));

    const saved: any = {};
    for (const key of Object.keys(OBJECT_REGISTRY)) {
        saved[key] = OBJECT_REGISTRY[key];
        delete OBJECT_REGISTRY[key];
    }
    try {
        for (const key of ["alpha_gun", "alpha_gun_camo", "beta_tank", "zebra"]) {
            OBJECT_REGISTRY[key] = null;
        }
        const named = fixture.image.resolve.filter((row: any) => row.arg);
        for (const row of named) {
            const logged = capture(() => {
                const result = resolve_object_type(row.arg);
                assert.equal(result, row.result, row.arg);
            });
            const similar = [];
            for (const line of logged) {
                if (line.startsWith("  ")) {
                    similar.push(line.slice(2));
                }
            }
            assert.deepEqual(similar, row.similar, row.arg);
            assert.equal(logged.length ? logged[0] : "", row.error, row.arg);
        }
        const folder = fs.mkdtempSync(path.join(os.tmpdir(), "twe5d-def-"));
        try {
            for (const row of fixture.image.resolve) {
                if (!row.file) {
                    continue;
                }
                const filePath = path.join(folder, row.file);
                fs.writeFileSync(filePath, row.text);
                const logged = capture(() => {
                    const result = resolve_object_type(filePath);
                    assert.equal(result, row.result, row.file);
                });
                const text = logged.join("\n");
                assert.equal(text.indexOf("no @register_object") !== -1, row.error_has_register, row.file);
            }
        } finally {
            fs.rmSync(folder, { recursive: true, force: true });
        }
    } finally {
        for (const key of Object.keys(OBJECT_REGISTRY)) {
            delete OBJECT_REGISTRY[key];
        }
        for (const key of Object.keys(saved)) {
            OBJECT_REGISTRY[key] = saved[key];
        }
    }
});
