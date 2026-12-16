/**
 * Parity for chunk 4C. test/generate_chunk_4c_fixtures.py runs the Python
 * sources and writes test/fixtures/chunk_4c.json. This file repeats those
 * seeds, fakes, and key sequences.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";

import { AIFactionStrategic } from "../code/ai/ai_faction_strategic.js";
import { AIFactionTactical } from "../code/ai/ai_faction_tactical.js";
import { GameMenu } from "../code/engine/game_menu.js";
import * as log from "../code/engine/log.js";
import { create_squads } from "../code/engine/squad_builder.js";
import { StrategicMenu } from "../code/engine/strategic_menu.js";
import * as world_builder from "../code/engine/world_builder.js";
import { World_Menu } from "../code/engine/world_menu.js";
import * as random from "../code/ts_compat/random.js";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

const fixture = JSON.parse(fs.readFileSync("test/fixtures/chunk_4c.json", "utf8"));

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

const SAVE_NAMES = [
    "alpha.sqlite",
    "mike.sqlite",
    "zulu.sqlite",
    "bravo.sqlite",
    "hotel.sqlite",
    "kilo.sqlite",
    "echo.sqlite",
    "india.sqlite",
    "lima.sqlite",
    "oscar.sqlite",
];

function useSaves(names: string[]): string | null {
    const folder = "saves";
    const backup = "saves_chunk4c_backup";
    if (fs.existsSync(backup)) {
        fs.rmSync(backup, { recursive: true, force: true });
    }
    let moved: string | null = null;
    if (fs.existsSync(folder)) {
        fs.renameSync(folder, backup);
        moved = backup;
    }
    fs.mkdirSync(folder);
    for (const name of names) {
        fs.writeFileSync(path.join(folder, name), "x");
    }
    return moved;
}

function restoreSaves(backup: string | null): void {
    fs.rmSync("saves", { recursive: true, force: true });
    if (backup !== null && fs.existsSync(backup)) {
        fs.renameSync(backup, "saves");
    }
}

class Graphics {
    mode: number;
    quit: boolean;
    screen_size: any;
    calls: any[];
    strategic_map: any;

    constructor(screen_size: any) {
        this.mode = 0;
        this.quit = false;
        this.screen_size = screen_size;
        this.calls = [];
        this.strategic_map = this;
    }

    start_new_campaign(): void {
        this.calls.push(["new"]);
    }

    load_campaign_from_save(savePath: string): void {
        this.calls.push(["load_save", savePath]);
    }

    load_scenario(faction: any, scenario: any): void {
        this.calls.push(["scenario", faction, scenario.name]);
    }

    load_custom_scenario(faction: any, year: any, german: any, soviet: any): void {
        this.calls.push(["custom", faction, year, german.slice(), soviet.slice()]);
    }

    load_quick_battle_forces(faction: any, forces: any): void {
        const areas = forces.map_areas ? forces.map_areas.slice() : [];
        const squads = forces.squads ? forces.squads.slice() : [];
        const rein = forces.reinforcement_squads ? forces.reinforcement_squads.slice() : [];
        this.calls.push([
            "quick",
            faction,
            forces.year,
            forces.defending_faction,
            areas,
            squads,
            rein,
        ]);
    }

    briefing_layout(banner: any, footer: any): any {
        this.calls.push(["layout", banner.title, footer.slice()]);
        return { page_size: 4 };
    }
}

function menuSnap(menu: any, graphics: Graphics): any {
    return {
        active_menu: menu.active_menu,
        menu_state: menu.menu_state,
        text: menu.text_queue.slice(),
        columns: menu.quick_columns,
        faction: menu.player_spawn_faction,
        quit: graphics.quit,
        mode: graphics.mode,
        calls: graphics.calls,
    };
}

function feed(menu: any, keys: string[]): any[] {
    const frames = [];
    for (const key of keys) {
        menu.handle_input(key);
        frames.push(menuSnap(menu, menu.graphics_engine));
    }
    return frames;
}

function square(name: string, control: string, g: number, s: number, a: number, c: number, flags: any = {}): any {
    return {
        name: name,
        map_control: control,
        german_count: g,
        soviet_count: s,
        american_count: a,
        civilian_count: c,
        rail_yard: !!flags.rail,
        airport: !!flags.airport,
        town: !!flags.town,
        hostile_count: flags.hostile || 0,
        north: null,
        south: null,
        east: null,
        west: null,
        map_objects: [],
    };
}

class StratMap {
    map_squares: any[];
    calls: any[];

    constructor(squares: any[]) {
        this.map_squares = squares;
        this.calls = [];
    }

    advance_turn(): void {
        this.calls.push("advance");
    }

    auto_resolve_battles(): void {
        this.calls.push("resolve");
    }

    save_and_exit_game(): void {
        this.calls.push("save");
    }

    load_world(sq: any, faction: any): void {
        this.calls.push(["load", sq.name, faction]);
    }
}

function stratSnap(menu: any): any {
    return {
        active_menu: menu.active_menu,
        menu_state: menu.menu_state,
        text: menu.text_queue.slice(),
        idle: menu.time_since_input,
        calls: menu.strategic_map.calls.slice(),
    };
}

class HumanAI {
    is_field_commander: boolean;
    squad: any;
    memory: any;
    large_pickup: any;
    calls: any[];

    constructor(commander: boolean) {
        this.is_field_commander = commander;
        this.squad = null;
        this.memory = {};
        this.large_pickup = null;
        this.calls = [];
    }

    switch_task_squad_leader(order: any): void {
        let area = null;
        if (order.world_area !== null) {
            area = order.world_area.name;
        }
        let coords = null;
        if (order.world_coords !== null) {
            coords = [order.world_coords[0], order.world_coords[1]];
        }
        this.calls.push({
            kind: "defend",
            area: area,
            coords: coords,
            threat: order.threat_direction,
        });
        this.memory.task_squad_leader = { orders: [order] };
    }

    switch_task_command(): void {
        this.calls.push({ kind: "command" });
    }

    switch_task_enter_vehicle(vehicle: any, vehicle_order: any): void {
        let coords = null;
        if (vehicle_order !== null && vehicle_order.world_coords !== null) {
            coords = [vehicle_order.world_coords[0], vehicle_order.world_coords[1]];
        }
        this.calls.push({
            kind: "enter",
            vehicle: vehicle.world_builder_identity,
            coords: coords,
        });
    }
}

class VehicleAI {
    is_towed_gun: boolean;
    turrets: any[];
    vehicle_crew: any[];
    radio: any;
    calls: any[];

    constructor() {
        this.is_towed_gun = false;
        this.turrets = [];
        this.vehicle_crew = [];
        this.radio = null;
        this.calls = [];
    }
}

class Obj {
    world_builder_identity: string;
    is_human: boolean;
    is_vehicle: boolean;
    name: string;
    world_coords: number[];
    rotation_angle: number;
    reset_image: boolean;
    is_player: boolean;
    ai: any;

    constructor(ident: string, human: boolean = true, vehicle: boolean = false, coords: number[] | null = null, commander: boolean = false) {
        this.world_builder_identity = ident;
        this.is_human = human;
        this.is_vehicle = vehicle;
        this.name = ident;
        this.world_coords = coords === null ? [0, 0] : coords.slice();
        this.rotation_angle = 0;
        this.reset_image = false;
        this.is_player = false;
        if (human) {
            this.ai = new HumanAI(commander);
        } else {
            this.ai = new VehicleAI();
        }
    }
}

class Grid {
    objects: any[];

    constructor(objects: any[]) {
        this.objects = objects;
    }

    get_objects_from_all_grid_squares(get_humans: boolean, get_vehicles: boolean): any[] {
        const out = [];
        for (const obj of this.objects) {
            if (get_humans && obj.is_human) {
                out.push(obj);
            }
            if (get_vehicles && obj.is_vehicle) {
                out.push(obj);
            }
        }
        return out;
    }
}

class Area {
    name: string;
    faction: string;
    coords: number[];
    german_count: number;
    soviet_count: number;
    american_count: number;

    constructor(name: string, faction: string, coords: number[]) {
        this.name = name;
        this.faction = faction;
        this.coords = coords.slice();
        this.german_count = 0;
        this.soviet_count = 0;
        this.american_count = 0;
    }

    get_location(): number[] {
        return this.coords.slice();
    }
}

class TacticalWorld {
    grid_manager: Grid;
    world_areas: any[];
    world_seconds: number;
    time_passed_seconds: number;
    tactical_ai: any;
    player: any;
    text_queue: any[];

    constructor(objects: any[], areas: any[]) {
        this.grid_manager = new Grid(objects);
        this.world_areas = areas;
        this.world_seconds = 10;
        this.time_passed_seconds = 5;
        this.tactical_ai = { german: { spawn_location: [-2000, -50] } };
        this.player = null;
        this.text_queue = [];
    }
}

function objSnap(obj: any): any {
    return {
        id: obj.world_builder_identity,
        coords: [obj.world_coords[0], obj.world_coords[1]],
        rotation: obj.rotation_angle,
        reset: obj.reset_image,
        calls: obj.ai.calls.slice(),
    };
}

function squadSnap(squad: any): any {
    let leader = null;
    if (squad.squad_leader !== null) {
        leader = squad.squad_leader.world_builder_identity;
    }
    return {
        name: squad.name,
        reinforcement: squad.is_reinforcement,
        leader: leader,
        members: squad.members.map(objSnap),
        vehicles: squad.vehicles.map(objSnap),
    };
}

function tacticalState(ai: any): any {
    return {
        think_rate: ai.think_rate,
        time_since_update: ai.time_since_update,
        fire_missions: ai.initial_fire_missions,
        squads: ai.squads.map(squadSnap),
        allied: ai.allied_humans.map((h: any) => h.world_builder_identity),
        hostile: ai.hostile_humans.map((h: any) => h.world_builder_identity),
        crewed: ai.allied_crewed_vehicles.map((v: any) => v.world_builder_identity),
        radio_rotation: ai.radio.rotation_angle,
        radio_frequency: ai.radio.ai.current_frequency,
        radio_power: ai.radio.ai.power_on,
    };
}

function buildTacticalObjects(): Obj[] {
    const members = String(world_builder.squad_data["Soviet 1943 Rifle"].members).split(",").map((m) => m.trim());
    const objects: Obj[] = [];
    for (const ident of members) {
        objects.push(new Obj(ident, true, false));
    }
    objects.push(new Obj("soviet_field_commander", true, false, null, true));
    objects.push(new Obj("soviet_t34_85", false, true));
    objects.push(new Obj("soviet_medic", true, false, [1, 0]));
    return objects;
}

test("squad builder and squad map objects match game data", () => {
    random.seed(41);
    const idents: string[] = [];
    const names = Object.keys(world_builder.squad_data);
    for (let index = 0; index < names.length && index < 4; index++) {
        const parts = String(world_builder.squad_data[names[index]].members).split(",");
        for (const part of parts) {
            idents.push(part.trim());
        }
    }
    for (let i = 0; i < 10; i++) {
        idents.push("civilian_man");
    }
    for (let i = 0; i < 3; i++) {
        idents.push("not_a_real_soldier");
    }
    random.shuffle(idents);
    const grouped = create_squads(idents.map((ident) => new Obj(ident)));
    const mapMain = [];
    for (const obj of world_builder.get_squad_map_objects("German 1944 Rifle")) {
        mapMain.push([obj.world_builder_identity, obj.name, obj.world_coords, obj.rotation, obj.inventory]);
    }
    const mapRein = [];
    for (const obj of world_builder.get_squad_map_objects("Soviet Medic", world_builder.REINFORCEMENT_MAP_COORDS)) {
        mapRein.push([obj.world_builder_identity, obj.world_coords]);
    }
    log.data_log.splice(0, log.data_log.length);
    const missing = world_builder.get_squad_map_objects("not a squad");
    const got = {
        input: idents,
        groups: grouped.map((squad) => squad.map((obj) => obj.world_builder_identity)),
        map_main: mapMain,
        map_rein: mapRein,
        missing_count: missing.length,
        missing_log: log.data_log.filter((row: any) => String(row.data).indexOf("not recognized") !== -1).map((row: any) => row.data),
    };
    deepEqual(got, fixture.squads, "squads");
});

test("squad helpers and scenario names match", () => {
    const names = world_builder.custom_scenario_squad_choices("german", 1944);
    const counted = world_builder.squad_counts_from_names([
        "German 1944 Rifle", "German Medic", "German 1944 Rifle", "nope",
    ]);
    log.data_log.splice(0, log.data_log.length);
    const expanded = world_builder.expand_squad_counts(
        ["German Medic", "missing squad"],
        { "German Medic": 2, "missing squad": 1 },
    );
    const got = {
        rifle_cost: world_builder.squad_unit_cost("German 1944 Rifle"),
        unknown_cost: world_builder.squad_unit_cost("no such squad"),
        budget_1944: world_builder.custom_scenario_budget_range(2500, 1944),
        budget_bad: world_builder.custom_scenario_budget_range("nope", 1944),
        choices_1944: names,
        choices_bad_year: world_builder.custom_scenario_squad_choices("soviet", "nope"),
        counts_order: counted[0],
        counts: counted[1],
        force_cost: world_builder.squad_force_cost(counted[0], counted[1]),
        expanded: expanded,
        faction_known: world_builder.squad_summary_faction("German 1944 Rifle"),
        faction_prefix: world_builder.squad_summary_faction("Soviet Mystery"),
        type_name: world_builder.squad_summary_type("German 1944 Rifle"),
        grouped: world_builder.group_squad_counts(world_builder.count_squad_names([
            "German 1944 Rifle", "German Medic", "Soviet 1944 Rifle", "German 1944 Rifle",
        ])),
        scenario_names: world_builder.scenario_data.map((row: any) => row.name),
    };
    deepEqual(got, fixture.helpers, "helpers");
});

test("quick battle and custom rolls match", () => {
    random.seed(11);
    const option1 = world_builder.roll_quick_battle_forces(1);
    const option4 = world_builder.roll_quick_battle_forces("4");
    random.seed(12);
    const custom = world_builder.generate_custom_scenario_forces(500, 1945);
    deepEqual({ option1: option1, option4: option4, custom: custom }, fixture.rolls, "rolls");
});

test("game menu key sequences match", () => {
    random.seed(101);
    const wide = new Graphics([1280, 720]);
    const wideMenu = new GameMenu(wide);
    assert.deepEqual(wideMenu.text_queue.slice(), fixture.game_menu.start_text);
    deepEqual(feed(wideMenu, ["3", "2", "1", "right", "r", "space"]), fixture.game_menu.wide, "wide");

    random.seed(202);
    const narrow = new Graphics([800, 600]);
    const narrowMenu = new GameMenu(narrow);
    deepEqual(feed(narrowMenu, ["3", "4", "1", "]", "down", "space"]), fixture.game_menu.narrow, "narrow");

    const scenario = new Graphics([1280, 720]);
    const scenarioMenu = new GameMenu(scenario);
    deepEqual(feed(scenarioMenu, ["4", "4", "5", "1"]), fixture.game_menu.scenario, "scenario");

    random.seed(303);
    const custom = new Graphics([1280, 720]);
    const customMenu = new GameMenu(custom);
    deepEqual(feed(customMenu, ["5", "2", "3", "+", "6", "]", "+", "9", "down", "+", "0", "0", "r", "1", "0", "3"]), fixture.game_menu.custom, "custom");
});

test("game menu save list follows directory order", () => {
    let backup = useSaves([]);
    let emptyFrames: any;
    try {
        const empty = new Graphics(null);
        const emptyMenu = new GameMenu(empty);
        emptyFrames = feed(emptyMenu, ["2"]);
    } finally {
        restoreSaves(backup);
    }
    backup = useSaves(SAVE_NAMES);
    let loadFrames: any;
    try {
        const loaded = new Graphics([100, 100]);
        const loadedMenu = new GameMenu(loaded);
        loadFrames = feed(loadedMenu, ["2", "1", "+", "1"]);
    } finally {
        restoreSaves(backup);
    }
    deepEqual(emptyFrames, fixture.game_menu.saves_empty, "saves empty");
    deepEqual(loadFrames, fixture.game_menu.saves, "saves");
});

test("strategic menu text and spawn choice match", () => {
    const home = square("home", "german", 3, 0, 0, 1, { rail: true });
    const north = square("north", "contested", 2, 2, 0, 0, { town: true, hostile: 2 });
    const east = square("east", "soviet", 0, 4, 0, 0, { rail: true });
    const south = square("south", "neutral", 0, 0, 0, 2, { airport: true });
    home.north = north;
    home.east = east;
    home.south = south;
    north.south = home;
    east.west = home;
    south.north = home;
    const smap = new StratMap([home, north, east, south]);
    const smenu = new StrategicMenu(smap);
    const frames = [stratSnap(smenu)];
    for (const key of ["2", "1"]) {
        smenu.handle_input(key);
        frames.push(stratSnap(smenu));
    }
    smenu.activate_menu(east);
    frames.push(stratSnap(smenu));
    smenu.handle_input("1");
    frames.push(stratSnap(smenu));
    smenu.handle_input("2");
    frames.push(stratSnap(smenu));
    smenu.update(30);
    frames.push(stratSnap(smenu));
    const resolveMap = new StratMap([north]);
    const resolve = new StrategicMenu(resolveMap);
    resolve.handle_input("2");
    deepEqual({
        clear: frames,
        resolve_text: resolve.text_queue.slice(),
        resolve_calls: resolveMap.calls.slice(),
    }, fixture.strategic_menu, "strategic menu");
});

test("strategic faction decisions over two turns match", () => {
    const home = square("home", "german", 3, 0, 0, 1, { rail: true });
    const north = square("north", "contested", 2, 2, 0, 0, { town: true, hostile: 2 });
    const east = square("east", "soviet", 0, 4, 0, 0, { rail: true });
    const south = square("south", "neutral", 0, 0, 0, 2, { airport: true });
    home.north = north;
    home.east = east;
    home.south = south;
    const smap = new StratMap([home, north, east, south]);
    const ai = new AIFactionStrategic(smap, "german");
    const probe = square("probe", "german", 6, 0, 0, 0);
    const emptyRes = square("empty", "neutral", 0, 0, 0, 0, { town: true });
    const held = square("held", "german", 0, 0, 0, 0, { rail: true });
    held.german_count = 2;
    const enemy = square("enemy", "soviet", 0, 3, 0, 0, { airport: true });
    enemy.soviet_count = 3;
    const many = square("many", "soviet", 0, 20, 1, 0, { town: true });
    const plain = square("plain", "neutral", 0, 2, 0, 0);
    probe.east = emptyRes;
    const soviet = new AIFactionStrategic(smap, "soviet");
    probe.west = plain;
    const scores = {
        none: ai.evaluate_neighbor(probe, null),
        empty_resource_east: ai.evaluate_neighbor(probe, emptyRes),
        held_resource: ai.evaluate_neighbor(probe, held),
        enemy_resource: ai.evaluate_neighbor(probe, enemy),
        too_many: ai.evaluate_neighbor(probe, many),
        plain: ai.evaluate_neighbor(probe, plain),
        soviet_west: soviet.evaluate_neighbor(probe, plain),
    };

    random.seed(11);
    const west = square("west", "german", 4, 0, 0, 0, { rail: true });
    const north2 = square("ridge", "german", 3, 1, 0, 0, { town: true, hostile: 1 });
    const east2 = square("fields", "soviet", 0, 5, 0, 0);
    west.east = east2;
    west.north = north2;
    north2.south = west;
    north2.east = east2;
    east2.west = west;
    for (const ident of ["german_kar98k", "german_kar98k", "german_fuel_can", "civilian_man"]) {
        west.map_objects.push({ world_builder_identity: ident });
    }
    const campaign: any = { map_squares: [west, north2, east2] };
    const faction = new AIFactionStrategic(campaign, "german");
    faction.set_initial_units(["German 1944 Rifle", "German Medic", "German Kubelwagen"]);
    const board = () => campaign.map_squares.map((sq: any) => ({
        name: sq.name,
        g: sq.german_count,
        s: sq.soviet_count,
        objects: sq.map_objects.map((obj: any) => obj.world_builder_identity),
    }));
    const turns = [board()];
    faction.advance_turn();
    turns.push(board());
    faction.advance_turn();
    turns.push(board());
    deepEqual({ scores: scores, turns: turns }, fixture.strategic_ai, "strategic ai");
});

test("tactical faction orders and ticks match", () => {
    random.seed(55);
    const areas = [new Area("village", "soviet", [800, 200]), new Area("hill", "german", [1500, -400])];
    const objects = buildTacticalObjects();
    const world = new TacticalWorld(objects, areas);
    const tactical = new AIFactionTactical(world, "soviet", [], ["german"], 4);
    tactical.spawn_location = [5000, 100];
    tactical.initial_controlled_world_areas = [areas[0]];
    tactical.start();
    const states = [tacticalState(tactical)];
    world.time_passed_seconds = 5;
    tactical.radio.ai.receive_queue.push("HQ,squad0,hello,extra");
    tactical.update();
    states.push(tacticalState(tactical));
    world.time_passed_seconds = 40;
    tactical.update();
    states.push(tacticalState(tactical));
    deepEqual(states, fixture.tactical_ai.states, "tactical states");
    deepEqual(tactical.radio.ai.receive_queue.slice(), fixture.tactical_ai.receive_after, "receive");

    random.seed(77);
    const gunner = new Obj("soviet_mosin_nagant", true, false);
    gunner.ai.memory.task_vehicle_crew = { fire_missions: [], vehicle_role: null };
    const weapon: any = { ai: { indirect_fire: true, indirect_range: 5000, range: 800, minimum_range: 100 } };
    const turret: any = { ai: { primary_weapon: weapon } };
    const vehicle = new Obj("soviet_su_76", false, true);
    const role: any = {
        role_occupied: true,
        is_gunner: true,
        turret: turret,
        human: gunner,
    };
    vehicle.ai.turrets = [turret];
    vehicle.ai.vehicle_crew = [role];
    const fireWorld = new TacticalWorld([gunner], [new Area("hill", "german", [2000, 0])]);
    fireWorld.world_seconds = 20;
    const fire = new AIFactionTactical(fireWorld, "soviet", [], ["german"], 2);
    fire.indirect_fire_vehicles = [vehicle];
    fire.initial_fire_missions = 1;
    fire.initial_fire_missions_deadline = 500;
    fire.think_rate = 3;
    fire.time_since_update = 10;
    fireWorld.time_passed_seconds = 1;
    fire.update();
    const missions = [];
    for (const mission of gunner.ai.memory.task_vehicle_crew.fire_missions) {
        missions.push({
            coords: mission.world_coords.slice(),
            rounds: mission.rounds_requested,
            expires: mission.expiration_time,
        });
    }
    fireWorld.world_seconds = 500;
    fire.time_since_update = 10;
    fire.update();
    deepEqual({
        missions: missions,
        left: fire.initial_fire_missions,
        waiting: fire.indirect_fire_vehicles.length,
        think_after_deadline: fire.think_rate,
        waiting_after_deadline: fire.indirect_fire_vehicles.length,
    }, fixture.tactical_ai.fire, "fire");
    const mystery = new AIFactionTactical(fireWorld, "polish", [], [], 1);
    assert.equal(mystery.get_area_enemy_count(areas[0]), fixture.tactical_ai.enemy_unknown);
    assert.equal(mystery.get_area_friendly_count(areas[0]) === undefined || mystery.get_area_friendly_count(areas[0]) === null, fixture.tactical_ai.friendly_missing);
});

test("world menu key sequence, coffee error, and hit marker match", () => {
    const calls: any[] = [];
    const player: any = {
        world_coords: [0, 0],
        is_player: true,
        is_human: true,
        name: "Hans",
    };
    player.ai = {
        inventory: [],
        memory: { current_task: "task_player_control" },
        large_pickup: null,
        collision_log: ["shot"],
        in_vehicle: () => false,
        blood_pressure: 98.26,
        hunger: 1.25,
        thirst: 2.0,
        fatigue: 0.04,
        confirmed_kills: 1,
        probable_kills: 0,
        is_medic: false,
        is_afv_trained: false,
        is_expert_marksman: false,
        is_field_commander: false,
        wearable_head: { name: "Stahlhelm" },
        wearable_upper_body: null,
        primary_weapon: null,
        throwable: null,
        antitank: null,
        wallet: { "German Military Script": 1.25 },
        in_building: false,
        pickup_object: (obj: any) => calls.push(["pickup", obj.name]),
        eat: (obj: any) => calls.push(["eat", obj.name]),
        drop_object: (obj: any) => calls.push(["drop", obj.name]),
        handle_event: (kind: any, data: any) => calls.push(["event", kind, data]),
        speak: (kind: any) => calls.push(["speak", kind]),
    };
    player.ai.squad = {
        faction: "german",
        members: [player],
        squad_leader: player,
        command_squad: null,
        commanded_squads: [],
    };
    player.add_inventory = (obj: any) => calls.push(["add", obj.name]);
    player.remove_inventory = (obj: any) => calls.push(["remove", obj.name]);

    const world: any = {
        player: player,
        debug_mode: false,
        time_passed_seconds: 30,
        text_queue: [],
        add_queue: [],
        remove_queue: [],
        map_square_name: "east",
        exit_world: false,
        vehicle_diagnostics: false,
        vehicle_diagnostics_vehicle: null,
        display_vehicle_text: false,
        tactical_ai: {},
        check_object_exists: () => true,
        aar_mode_enabled: false,
        toggle_hit_markers: () => calls.push(["markers"]),
        kill_all_nonplayer_humans: () => calls.push(["kill"]),
    };

    const menu = new World_Menu(world);
    const frames: any[] = [];
    const snap = () => {
        frames.push({
            active: menu.active_menu,
            state: menu.menu_state,
            text: menu.text_queue.slice(),
            calls: calls.slice(),
            world_text: world.text_queue.slice(),
            diagnostics: world.vehicle_diagnostics,
            paused: world.is_paused === undefined ? null : world.is_paused,
            player: world.player.name,
        });
    };

    menu.handle_input("tilde");
    snap();
    menu.handle_input("3");
    snap();
    menu.handle_input("1");
    snap();
    menu.handle_input("esc");
    snap();

    const apple: any = {
        name: "green_apple",
        description: "A tart apple.",
        world_coords: [3, 4],
        is_consumable: true,
        is_vehicle: false,
        is_gun: false,
        is_handheld_antitank: false,
        is_container: false,
        is_human: false,
        is_airplane: false,
        is_radio: false,
        is_hit_marker: false,
    };
    menu.activate_menu(apple);
    snap();
    menu.handle_input("1");
    snap();

    const items: any[] = [];
    for (let index = 0; index < 11; index++) {
        items.push({ name: "item" + String(index) });
    }
    const crate: any = {
        name: "crate",
        description: "",
        world_coords: [10, 0],
        is_human: false,
        is_vehicle: false,
        is_gun: false,
        is_handheld_antitank: false,
        is_container: true,
        is_consumable: false,
        is_radio: false,
        is_hit_marker: false,
        is_airplane: false,
        is_player: false,
        volume: 30,
        weight: 8,
        ai: { inventory: items },
        remove_inventory: (obj: any) => {
            const at = items.indexOf(obj);
            if (at !== -1) {
                items.splice(at, 1);
            }
            calls.push(["crate_remove", obj.name]);
        },
        add_inventory: (obj: any) => {
            items.push(obj);
            calls.push(["crate_add", obj.name]);
        },
    };
    menu.activate_menu(crate);
    snap();
    menu.handle_input("+");
    snap();
    menu.handle_input("1");
    snap();
    menu.handle_input("z");
    snap();
    menu.handle_input("tilde");
    menu.update();
    snap();
    deepEqual(frames, fixture.world_menu.frames, "world menu");

    const bean = { name: "coffee_beans", volume: 1.5, weight: 0.25 };
    player.ai.inventory = [bean];
    const grinder: any = {
        name: "coffee_grinder",
        is_vehicle: false,
        is_gun: false,
        is_handheld_antitank: false,
        is_container: false,
        is_human: false,
        is_airplane: false,
        is_consumable: false,
        is_radio: false,
        is_hit_marker: false,
    };
    const coffee = new World_Menu(world);
    let error: string | null = null;
    try {
        coffee.activate_menu(grinder);
        coffee.handle_input("4");
    } catch (err: any) {
        if (err instanceof TypeError) {
            error = String(err.message);
        } else {
            throw err;
        }
    }
    assert.equal(error, fixture.world_menu.coffee_error);
    deepEqual(coffee.text_queue.slice(), fixture.world_menu.coffee_text, "coffee text");

    const tank = { name: "the tank" };
    const hit: any = {
        name: "hit_marker",
        is_vehicle: false,
        is_gun: false,
        is_handheld_antitank: false,
        is_container: false,
        is_human: false,
        is_airplane: false,
        is_consumable: false,
        is_radio: false,
        is_hit_marker: true,
        ai: {
            hit_data: {
                hit_object_name: "tank",
                projectile_name: "AP",
                penetrated: true,
                hit_side: "front",
                hit_compartment: "crew",
                distance: 400,
                result: "knocked out",
            },
            hit_object: tank,
        },
    };
    const hitMenu = new World_Menu(world);
    hitMenu.activate_menu(hit);
    hitMenu.handle_input("1");
    deepEqual({
        active: hitMenu.active_menu,
        text: hitMenu.text_queue.slice(),
        diagnostics: world.vehicle_diagnostics,
        vehicle: world.vehicle_diagnostics_vehicle.name,
    }, fixture.world_menu.hit, "hit");
});
