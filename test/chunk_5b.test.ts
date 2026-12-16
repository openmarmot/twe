/**
 * Parity for chunk 5B. test/generate_chunk_5b_fixtures.py runs the Python
 * sources and writes test/fixtures/chunk_5b.json. This file repeats those
 * seeds, fakes, and call order.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { MapObject } from "../code/engine/map_object.js";
import { MapSquare } from "../code/engine/map_square.js";
import * as map_generator from "../code/engine/map_generator.js";
import { StrategicMap } from "../code/engine/strategic_map.js";
import * as world_builder from "../code/engine/world_builder.js";
import { sqlite_connect } from "../code/ts_compat/io.js";
import * as random from "../code/ts_compat/random.js";

const fixture = JSON.parse(fs.readFileSync("test/fixtures/chunk_5b.json", "utf8"));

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

function capture(fn: () => void): string {
    const lines: string[] = [];
    const orig = console.log;
    console.log = (...args: any[]) => {
        const parts = [];
        for (let i = 0; i < args.length; i++) {
            parts.push(args[i] === undefined || args[i] === null ? String(args[i]) : String(args[i]));
        }
        lines.push(parts.join(" "));
    };
    try {
        fn();
    } finally {
        console.log = orig;
    }
    if (lines.length === 0) {
        return "";
    }
    return lines.join("\n") + "\n";
}

function isSnap(value: any): boolean {
    return value !== null && typeof value === "object" && !Array.isArray(value)
        && typeof value.id === "string" && Array.isArray(value.coords) && Array.isArray(value.inv);
}

function rebuild(value: any): any {
    if (Array.isArray(value)) {
        const out = [];
        for (let i = 0; i < value.length; i++) {
            out.push(rebuild(value[i]));
        }
        return out;
    }
    if (isSnap(value)) {
        return new MapObject(value.id, value.name, value.coords.slice(), value.rot, value.inv.slice());
    }
    return value;
}

function snapObj(obj: any): any {
    return {
        id: obj.world_builder_identity,
        name: obj.name,
        coords: [obj.world_coords[0], obj.world_coords[1]],
        rot: obj.rotation,
        inv: obj.inventory.slice(),
    };
}

function snapWo(obj: any): any {
    const inv = [];
    if (obj.ai != null && "inventory" in obj.ai) {
        for (let i = 0; i < obj.ai.inventory.length; i++) {
            const item = obj.ai.inventory[i];
            inv.push({
                id: item.world_builder_identity,
                rot: item.rotation_angle,
                name: item.name,
            });
        }
    }
    return {
        id: obj.world_builder_identity,
        name: obj.name,
        coords: [obj.world_coords[0], obj.world_coords[1]],
        rot: obj.rotation_angle,
        inv: inv,
        no_save: obj.no_save,
    };
}

function snapArea(area: any): any {
    return {
        name: area.name,
        area_type: area.area_type,
        coords: [area.world_coords[0], area.world_coords[1]],
    };
}

function snapSquare(square: any): any {
    const identities = [];
    for (let i = 0; i < square.map_objects.length; i++) {
        identities.push(square.map_objects[i].world_builder_identity);
    }
    return {
        name: square.name,
        screen: [square.screen_coords[0], square.screen_coords[1]],
        north: square.north === null ? null : square.north.name,
        south: square.south === null ? null : square.south.name,
        west: square.west === null ? null : square.west.name,
        east: square.east === null ? null : square.east.name,
        airport: square.airport,
        rail_yard: square.rail_yard,
        town: square.town,
        control: square.map_control,
        image_index: square.image_index,
        german: square.german_count,
        soviet: square.soviet_count,
        american: square.american_count,
        civilian: square.civilian_count,
        hostile: square.hostile_count,
        identities: identities,
    };
}

function snapBanks(sm: any): any[] {
    const banks = [];
    const names = Object.keys(sm.banks);
    for (let i = 0; i < names.length; i++) {
        const bank = sm.banks[names[i]];
        const accounts = [];
        const numbers = Object.keys(bank.accounts);
        for (let j = 0; j < numbers.length; j++) {
            accounts.push([String(numbers[j]), bank.accounts[numbers[j]]]);
        }
        banks.push({
            name: bank.name,
            currencies: bank.currencies_accepted.slice(),
            commodities: bank.commodities_accepted.slice(),
            factions: bank.factions_accepted.slice(),
            markup: bank.exchange_markup,
            internal: bank.bank_internal_account,
            increment: bank.account_increment,
            accounts: accounts,
        });
    }
    return banks;
}

function snapAi(sm: any): any[] {
    const out = [];
    const factions = Object.keys(sm.strategic_ai);
    for (let i = 0; i < factions.length; i++) {
        const ai = sm.strategic_ai[factions[i]];
        out.push({
            faction: ai.faction,
            bank: ai.treasury_bank_name,
            account: ai.treasury_account_number,
        });
    }
    return out;
}

class FakeWorld {
    world_areas: any[];
    add_queue: any[];
    tactical_ai: any;
    started: boolean;
    grid_manager: any;
    _objects: any[];

    constructor() {
        this.world_areas = [];
        this.add_queue = [];
        this.tactical_ai = {
            german: { initial_controlled_world_areas: null },
            soviet: { initial_controlled_world_areas: null },
            american: { initial_controlled_world_areas: null },
        };
        this.started = false;
        this.grid_manager = this;
        this._objects = [];
    }

    process_add_remove_queue(): void {
        this._objects = this.add_queue.slice();
    }

    get_all_objects(): any[] {
        return this._objects;
    }

    start(): void {
        this.started = true;
    }
}

class Graphics {
    quit: boolean;
    mode: number;
    calls: any[];
    world: any;

    constructor() {
        this.quit = false;
        this.mode = 0;
        this.calls = [];
        this.world = null;
    }

    load_world(faction: any, name: any, objects: any, defending: any): void {
        this.calls.push([faction, name, defending, objects.length]);
    }
}

function sqliteBytesEqual(actual: Buffer, expected: Buffer, label: string): void {
    assert.equal(actual.length, expected.length, label + " length " + actual.length + " vs " + expected.length);
    const other = [];
    for (let i = 0; i < actual.length; i++) {
        if (actual[i] !== expected[i] && (i < 96 || i > 99)) {
            other.push(i);
        }
    }
    assert.deepEqual(other, [], label + " byte diffs outside the sqlite version stamp");
}

function dumpDb(file: string): any {
    const conn = sqlite_connect(file);
    const cursor = conn.cursor();
    cursor.execute("SELECT type, name, tbl_name, sql FROM sqlite_master ORDER BY rowid");
    const master = cursor.fetchall();
    const tables = [];
    for (let i = 0; i < master.length; i++) {
        if (master[i][0] !== "table") {
            continue;
        }
        const rows = conn.cursor();
        rows.execute("SELECT * FROM " + master[i][1]);
        tables.push({
            name: master[i][1],
            sql: master[i][3],
            rows: rows.fetchall(),
        });
    }
    conn.close();
    return { master: master, tables: tables };
}

test("world_builder and map_generator export every Python top-level name", () => {
    for (let i = 0; i < fixture.world_builder_names.length; i++) {
        const name = fixture.world_builder_names[i];
        assert.ok(Object.prototype.hasOwnProperty.call(world_builder, name), "world_builder." + name);
    }
    for (let i = 0; i < fixture.map_generator_names.length; i++) {
        const name = fixture.map_generator_names[i];
        assert.ok(Object.prototype.hasOwnProperty.call(map_generator, name), "map_generator." + name);
    }
    const proto = StrategicMap.prototype as any;
    for (let i = 0; i < fixture.strategic_methods.length; i++) {
        const name = fixture.strategic_methods[i];
        if (name === "__init__") {
            continue;
        }
        assert.equal(typeof proto[name], "function", "StrategicMap." + name);
    }
    const listNames = Object.keys(fixture.lists);
    for (let i = 0; i < listNames.length; i++) {
        const name = listNames[i];
        deepEqual((world_builder as any)[name], fixture.lists[name], name);
    }
    assert.equal(map_generator.ROAD_SEGMENT_LENGTH, fixture.road.ROAD_SEGMENT_LENGTH);
    assert.equal(map_generator.ROAD_WIDTH, fixture.road.ROAD_WIDTH);
});

test("map generator output matches Python for the same seeds", () => {
    const cases = fixture.map_cases;
    for (let i = 0; i < cases.length; i++) {
        const item = cases[i];
        const label = item.fn + " seed " + item.seed;
        random.seed(item.seed);
        let stdout = "";
        let result: any = null;
        stdout = capture(() => {
            const args = rebuild(item.args);
            result = (map_generator as any)[item.fn](...args);
        });
        const objects = [];
        for (let j = 0; j < result.length; j++) {
            objects.push(snapObj(result[j]));
        }
        assert.equal(objects.length, item.objects.length, label + " count");
        deepEqual(objects, item.objects, label);
        deepEqual(stdout, item.stdout, label + " stdout");
    }
});

test("squad and map-area parsers, summary, and gun lists stay in order", () => {
    for (let i = 0; i < fixture.parse_squad.length; i++) {
        const item = fixture.parse_squad[i];
        const stdout = capture(() => {
            const squads = world_builder.parse_squad_list(item.text);
            deepEqual(squads, item.squads, "parse_squad " + i);
        });
        assert.equal(stdout, item.stdout, "parse_squad stdout " + i);
    }
    for (let i = 0; i < fixture.parse_areas.length; i++) {
        const item = fixture.parse_areas[i];
        const stdout = capture(() => {
            const areas = world_builder.parse_map_areas(item.text);
            deepEqual(areas, item.areas, "parse_areas " + i);
        });
        assert.equal(stdout, item.stdout, "parse_areas stdout " + i);
    }
    deepEqual(world_builder.filter_squad_counts(fixture.summary_counts, "german"), fixture.filtered.german, "filter german");
    deepEqual(world_builder.filter_squad_counts(fixture.summary_counts, "soviet"), fixture.filtered.soviet, "filter soviet");
    deepEqual(world_builder.filter_squad_counts(fixture.summary_counts, "american"), fixture.filtered.american, "filter american");
    deepEqual(world_builder.filter_squad_counts({}, "german"), fixture.filtered.empty, "filter empty");
    deepEqual(world_builder.filter_squad_counts(null, "german"), fixture.filtered.none, "filter none");
    const stdout = capture(() => {
        world_builder.print_quick_battle_squad_summary(
            1944,
            ["German 1944 Rifle", "German 1944 Rifle", "Soviet 1944 SMG", "Nope Squad"],
            ["German Medic", "German 1944 Rifle"],
            "Practice",
        );
    });
    assert.equal(stdout, fixture.summary_stdout);
});

test("spawn_map_pointer copies coords and keeps the three pin types", () => {
    const world = new FakeWorld();
    const source = [4, 5];
    world_builder.spawn_map_pointer(world, source, "normal");
    source[0] = 99;
    world_builder.spawn_map_pointer(world, [1, 2], "blue");
    world_builder.spawn_map_pointer(world, [8, 9], "orange");
    world_builder.spawn_map_pointer(world, [3, 3], "red");
    const pointers = [];
    for (let i = 0; i < world.add_queue.length; i++) {
        const obj = world.add_queue[i];
        pointers.push({
            images: obj.image_list.slice(),
            render_level: obj.render_level,
            is_map_pointer: obj.is_map_pointer,
            target: obj.ai.target_coords.slice(),
        });
    }
    deepEqual(pointers, fixture.pointers, "pointers");
});

test("convert map objects and load_world match Python spawns", () => {
    random.seed(30);
    const convertWorld = new FakeWorld();
    const inputs = [
        new MapObject("world_area_town", "hamlet", [5, 6], 0, []),
        new MapObject("crate", "supply", [8, 9], 40, ["bandage", "bandage"]),
        new MapObject("not_a_real_object", "ghost", [1, 1], 15, []),
        new MapObject("warehouse", "none", [3, 4], 10, []),
        new MapObject("warehouse", "", [7, 8], 20, []),
    ];
    const stdout = capture(() => {
        world_builder.convert_map_objects_to_world_objects(convertWorld, inputs);
    });
    const areas = [];
    for (let i = 0; i < convertWorld.world_areas.length; i++) {
        areas.push(snapArea(convertWorld.world_areas[i]));
    }
    const objects = [];
    for (let i = 0; i < convertWorld.add_queue.length; i++) {
        objects.push(snapWo(convertWorld.add_queue[i]));
    }
    deepEqual({ areas: areas, objects: objects, stdout: stdout }, {
        areas: fixture.convert.areas,
        objects: fixture.convert.objects,
        stdout: fixture.convert.stdout,
    }, "convert");
    const back = new MapSquare("A0", [0, 0]);
    world_builder.convert_world_objects_to_map_objects(convertWorld, back);
    const backSnaps = [];
    for (let i = 0; i < back.map_objects.length; i++) {
        backSnaps.push(snapObj(back.map_objects[i]));
    }
    deepEqual(backSnaps, fixture.convert_back, "convert back");

    random.seed(31);
    const dynamicWorld = new FakeWorld();
    world_builder.generate_dynamic_world_areas(dynamicWorld);
    const dynamic = [];
    for (let i = 0; i < dynamicWorld.world_areas.length; i++) {
        dynamic.push(snapArea(dynamicWorld.world_areas[i]));
    }
    deepEqual(dynamic, fixture.dynamic_areas, "dynamic areas");

    for (let i = 0; i < fixture.load_world.length; i++) {
        const item = fixture.load_world[i];
        random.seed(item.seed);
        const host = new FakeWorld();
        const mapObjects = [];
        if (item.faction === "german") {
            mapObjects.push(new MapObject("world_area_town", "hold", [12, 13], 0, []));
        } else if (item.faction === "mixed") {
            mapObjects.push(new MapObject("world_area_airport", "strip", [1, 2], 0, []));
        } else if (item.faction === "contested") {
            mapObjects.push(new MapObject("crate", "", [2, 3], 5, []));
        }
        const loadStdout = capture(() => {
            world_builder.load_world(host, mapObjects, item.faction);
        });
        const loadAreas = [];
        for (let a = 0; a < host.world_areas.length; a++) {
            loadAreas.push(snapArea(host.world_areas[a]));
        }
        const loadObjects = [];
        for (let a = 0; a < host.add_queue.length; a++) {
            loadObjects.push(snapWo(host.add_queue[a]));
        }
        const controlled = host.tactical_ai.german.initial_controlled_world_areas;
        const controlledSnaps = controlled === null ? null : controlled.map(snapArea);
        deepEqual({
            started: host.started,
            areas: loadAreas,
            objects: loadObjects,
            controlled: controlledSnaps,
            stdout: loadStdout,
        }, {
            started: item.started,
            areas: item.areas,
            objects: item.objects,
            controlled: item.controlled,
            stdout: item.stdout,
        }, "load_world " + item.faction);
    }
});

test("battle map assembly matches Python", () => {
    const cases = fixture.assemble;
    for (let i = 0; i < cases.length; i++) {
        const item = cases[i];
        const label = item.fn + " seed " + item.seed;
        random.seed(item.seed);
        let result: any = null;
        const stdout = capture(() => {
            if (item.fn === "assemble_battle_map_objects") {
                result = (world_builder.assemble_battle_map_objects as any)(...item.args);
            } else {
                const container = [null];
                (world_builder as any)[item.fn](...item.args, container);
                result = container[0];
            }
        });
        const objects = [];
        for (let j = 0; j < result.map_objects.length; j++) {
            objects.push(snapObj(result.map_objects[j]));
        }
        assert.equal(result.name, item.name, label + " name");
        assert.equal(result.year, item.year, label + " year");
        assert.equal(result.defending_faction, item.defending_faction, label + " defender");
        assert.equal(stdout, item.stdout, label + " stdout");
        deepEqual(objects, item.objects, label);
    }
});

test("strategic map schema, features, units, and save bytes match Python", () => {
    const schemaDir = fs.mkdtempSync(path.join(os.tmpdir(), "twe5b-schema-"));
    const schemaPath = path.join(schemaDir, "schema.sqlite");
    const graphics = new Graphics();
    const campaign = new StrategicMap(graphics);
    campaign.save_file_name = schemaPath;
    campaign.create_new_save_file();
    const pySchema = path.join(schemaDir, "py-schema.sqlite");
    fs.writeFileSync(pySchema, Buffer.from(fixture.schema_b64, "base64"));
    deepEqual(dumpDb(schemaPath), dumpDb(pySchema), "schema rows");
    campaign.create_map_squares();
    const squares = [];
    for (let i = 0; i < campaign.map_squares.length; i++) {
        squares.push(snapSquare(campaign.map_squares[i]));
    }
    deepEqual(squares, fixture.schema_squares, "schema squares");

    random.seed(42);
    campaign.generate_initial_map_features();
    const features = [];
    for (let i = 0; i < campaign.map_squares.length; i++) {
        features.push(snapSquare(campaign.map_squares[i]));
    }
    deepEqual(features, fixture.features, "features");
    campaign.generate_initial_civilians();
    const civilians = [];
    for (let i = 0; i < campaign.map_squares.length; i++) {
        const square = campaign.map_squares[i];
        for (let j = 0; j < square.map_objects.length; j++) {
            const obj = square.map_objects[j];
            civilians.push({
                square: square.name,
                id: obj.world_builder_identity,
                name: obj.name,
                coords: [obj.world_coords[0], obj.world_coords[1]],
                rot: obj.rotation,
            });
        }
    }
    deepEqual(civilians, fixture.civilians, "civilians");
    campaign.create_banks();
    campaign.create_strategic_ai();
    deepEqual(snapBanks(campaign), fixture.banks_before_save, "banks");
    deepEqual(snapAi(campaign), fixture.ai_before_save, "ai");
    campaign.generate_initial_units();
    const units = [];
    for (let i = 0; i < campaign.map_squares.length; i++) {
        units.push(snapSquare(campaign.map_squares[i]));
    }
    deepEqual(units, fixture.units, "units");
    campaign.advance_turn();
    const after = [];
    for (let i = 0; i < campaign.map_squares.length; i++) {
        after.push(snapSquare(campaign.map_squares[i]));
    }
    deepEqual(after, fixture.after_advance, "advance");
    campaign.handle_keydown("esc");
    deepEqual({
        active_menu: campaign.strategic_menu.active_menu,
        menu_state: campaign.strategic_menu.menu_state,
        text: campaign.strategic_menu.text_queue.slice(),
    }, fixture.menu, "menu");
    campaign.load_world(campaign.map_squares[0], "german");
    deepEqual(graphics.calls[graphics.calls.length - 1], fixture.load_call, "load_world call");

    const popDir = fs.mkdtempSync(path.join(os.tmpdir(), "twe5b-pop-"));
    const popPath = path.join(popDir, "pop.sqlite");
    const populated = new StrategicMap(new Graphics());
    populated.map_size = 2;
    populated.save_file_name = popPath;
    populated.create_new_save_file();
    populated.create_map_squares();
    populated.map_squares[0].map_objects.push(new MapObject("warehouse", "old", [10, 20], 90, []));
    populated.map_squares[0].map_objects.push(new MapObject("road_300", "road_300", [1.5, -2.25], 12.5, ["bandage", "crate"]));
    populated.map_squares[1].map_objects.push(new MapObject("german_kar98k", "rifle", [0, 0], 0, []));
    populated.map_squares[3].map_objects.push(new MapObject("soviet_mosin_nagant", "rifle", [4, 5], 180, ["ppsh41"]));
    populated.create_banks();
    populated.create_strategic_ai();
    populated.save_everything();
    const pyPop = path.join(popDir, "py-pop.sqlite");
    fs.writeFileSync(pyPop, Buffer.from(fixture.pop_b64, "base64"));
    deepEqual(dumpDb(popPath), dumpDb(pyPop), "populated rows");

    const smallDir = fs.mkdtempSync(path.join(os.tmpdir(), "twe5b-small-"));
    const smallPath = path.join(smallDir, "small.sqlite");
    const small = new StrategicMap(new Graphics());
    small.map_size = 1;
    small.save_file_name = smallPath;
    small.create_new_save_file();
    small.create_map_squares();
    small.map_squares[0].map_objects.push(new MapObject("warehouse", "old", [10, 20], 90, []));
    small.map_squares[0].map_objects.push(new MapObject("road_300", "road_300", [1.5, -2.25], 12.5, ["bandage", "crate"]));
    small.save_all_maps();
    sqliteBytesEqual(fs.readFileSync(smallPath), Buffer.from(fixture.small_b64, "base64"), "small save");

    const pyPath = path.join(popDir, "from-python.sqlite");
    fs.writeFileSync(pyPath, Buffer.from(fixture.pop_b64, "base64"));
    const reloaded = new StrategicMap(new Graphics());
    reloaded.load_campaign_from_save(pyPath);
    const reloadedSquares = [];
    for (let i = 0; i < reloaded.map_squares.length; i++) {
        reloadedSquares.push(snapSquare(reloaded.map_squares[i]));
    }
    deepEqual({
        squares: reloadedSquares,
        banks: snapBanks(reloaded),
        ai: snapAi(reloaded),
    }, fixture.reloaded, "load python save");

    random.seed(99);
    const namer = new StrategicMap(new Graphics());
    const filename = namer.generate_save_filename();
    const filenameShort = namer.generate_save_filename(3);
    const random8 = filename.split("_").pop().replace(".sqlite", "");
    const random3 = filenameShort.split("_").pop().replace(".sqlite", "");
    assert.equal(random8, fixture.filename_parts.random8);
    assert.equal(random3, fixture.filename_parts.random3);
    assert.equal(filename.startsWith("saves/save_"), fixture.filename_parts.prefix8);
    assert.equal(filenameShort.startsWith("saves/save_"), fixture.filename_parts.prefix3);
    assert.match(filename, /^saves\/save_\d{8}_\d{6}_[A-Za-z0-9]{8}\.sqlite$/);
    assert.match(filenameShort, /^saves\/save_\d{8}_\d{6}_[A-Za-z0-9]{3}\.sqlite$/);

    random.seed(50);
    const resolver = new StrategicMap(new Graphics());
    const left = new MapSquare("A0", [0, 0]);
    const right = new MapSquare("B0", [65, 0]);
    left.east = right;
    right.west = left;
    left.map_objects = [
        new MapObject("german_kar98k", "a", [0, 0], 0, []),
        new MapObject("german_kar98k", "b", [1, 0], 0, []),
        new MapObject("german_mp40", "c", [2, 0], 0, []),
        new MapObject("soviet_mosin_nagant", "d", [3, 0], 0, []),
        new MapObject("crate", "box", [4, 0], 0, []),
    ];
    right.map_objects = [
        new MapObject("german_kar98k", "e", [0, 0], 0, []),
        new MapObject("soviet_ppsh41", "f", [1, 0], 0, []),
    ];
    resolver.map_squares = [left, right];
    const resolveStdout = capture(() => {
        resolver.auto_resolve_battles();
    });
    const resolved = [];
    for (let i = 0; i < resolver.map_squares.length; i++) {
        resolved.push(snapSquare(resolver.map_squares[i]));
    }
    deepEqual({ squares: resolved, stdout: resolveStdout }, fixture.auto_resolve, "auto resolve");

    const unloadDir = fs.mkdtempSync(path.join(os.tmpdir(), "twe5b-unload-"));
    const unloadPath = path.join(unloadDir, "unload.sqlite");
    const unloadGraphics = new Graphics();
    const unloader = new StrategicMap(unloadGraphics);
    unloader.map_size = 1;
    unloader.save_file_name = unloadPath;
    unloader.create_new_save_file();
    unloader.create_map_squares();
    unloader.create_banks();
    unloader.create_strategic_ai();
    const host = new FakeWorld();
    host.world_areas.push({
        area_type: "town", name: "kept", world_coords: [9, 8],
    });
    host.world_areas.push({
        area_type: "dynamic", name: "west", world_coords: [-5000, 0],
    });
    host._objects = [
        {
            world_builder_identity: "crate",
            name: "supply",
            world_coords: [3, 4],
            no_save: false,
            ai: { inventory: [{ world_builder_identity: "bandage" }] },
        },
        {
            world_builder_identity: "spark",
            name: "spark",
            world_coords: [1, 1],
            no_save: true,
            ai: {},
        },
    ];
    unloadGraphics.world = {
        map_square_name: "A0",
        world_areas: host.world_areas,
        grid_manager: host,
    };
    unloader.unload_world();
    const pyUnload = path.join(unloadDir, "py-unload.sqlite");
    fs.writeFileSync(pyUnload, Buffer.from(fixture.unload_b64, "base64"));
    deepEqual(dumpDb(unloadPath), dumpDb(pyUnload), "unload rows");
    const unloadSquares = [];
    for (let i = 0; i < unloader.map_squares.length; i++) {
        unloadSquares.push(snapSquare(unloader.map_squares[i]));
    }
    deepEqual({
        mode: unloadGraphics.mode,
        menu: unloader.strategic_menu.active_menu,
        text: unloader.strategic_menu.text_queue.slice(),
        squares: unloadSquares,
    }, fixture.unload_state, "unload state");
});
