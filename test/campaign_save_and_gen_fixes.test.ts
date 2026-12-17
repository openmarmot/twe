/**
 * Campaign save/load and generation fixes for issues #270 and #271.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { OBJECT_REGISTRY } from "../code/engine/object_registry.js";
import { MapObject } from "../code/engine/map_object.js";
import { MapSquare } from "../code/engine/map_square.js";
import * as log from "../code/engine/log.js";
import * as map_generator from "../code/engine/map_generator.js";
import { StrategicMap } from "../code/engine/strategic_map.js";
import * as world_builder from "../code/engine/world_builder.js";

const COLUMN_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const temps: string[] = [];

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
    for (let i = 0; i < temps.length; i++) {
        fs.rmSync(temps[i], { recursive: true, force: true });
    }
});

function temp_dir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "twe-campaign-"));
    temps.push(dir);
    return dir;
}

function new_map(save_path: string, map_size: number): StrategicMap {
    const sm = new StrategicMap(null);
    sm.map_size = map_size;
    sm.save_file_name = save_path;
    sm.create_new_save_file();
    sm.create_map_squares();
    return sm;
}

function battle_world(): any {
    return {
        world_areas: [],
        tactical_ai: {
            "german": { initial_controlled_world_areas: [] },
            "soviet": { initial_controlled_world_areas: [] },
            "american": { initial_controlled_world_areas: [] },
        },
        process_add_remove_queue(): void {
        },
        start(): void {
        },
    };
}

function town_map_objects(): MapObject[] {
    return [
        new MapObject("world_area_town", "west village", [0, 0], 0, []),
        new MapObject("world_area_town", "east village", [4000, 0], 0, []),
    ];
}

function controlled_names(world: any, faction: string): string[] {
    const areas = world.tactical_ai[faction].initial_controlled_world_areas;
    const names = [];
    for (let i = 0; i < areas.length; i++) {
        names.push(areas[i].name);
    }
    return names;
}

test("save and load keeps bank ids and reloads empty lists as []", () => {
    const dir = temp_dir();
    const save_path = path.join(dir, "campaign.sqlite");
    const sm = new_map(save_path, 2);
    sm.create_banks();
    sm.create_strategic_ai();

    const reich = sm.banks["Reichsbank"];
    reich.accounts[reich.account_increment] = {
        "German Reichsmark": 50,
        "US Dollar": 3,
    };
    const empty_account = reich.create_account();
    reich.accounts[empty_account] = {};
    reich.bank_internal_account = 4;
    const saved_increment = reich.account_increment;

    const alpen = sm.banks["Alpen Kreditbank"];
    alpen.currencies_accepted = [];
    alpen.commodities_accepted = [];
    alpen.factions_accepted = [];

    const volks = sm.banks["Volksbank"];
    volks.commodities_accepted = ["fuel", "grain"];

    let square = sm.map_squares[0];
    for (let i = 0; i < sm.map_squares.length; i++) {
        if (sm.map_squares[i].name === "A0") {
            square = sm.map_squares[i];
        }
    }
    square.map_objects.push(new MapObject("crate", "crate", [10, -20], 40, []));
    square.map_objects.push(new MapObject("barrel", "barrel", [1, 2], 0, ["bandage", "beer"]));

    sm.save_everything();

    const loaded = new StrategicMap(null);
    loaded.map_size = 2;
    loaded.load_campaign_from_save(save_path);

    const loaded_reich = loaded.banks["Reichsbank"];
    assert.equal(typeof loaded_reich.bank_internal_account, "number");
    assert.equal(typeof loaded_reich.account_increment, "number");
    assert.equal(loaded_reich.bank_internal_account, 4);
    assert.equal(loaded_reich.account_increment, saved_increment);
    assert.equal(loaded_reich.accounts[1]["German Reichsmark"], 50);
    assert.equal(loaded_reich.accounts[1]["US Dollar"], 3);
    assert.deepEqual(loaded_reich.accounts[empty_account], {});

    const next = loaded_reich.create_account();
    assert.equal(next, saved_increment + 1);
    assert.equal(loaded_reich.accounts[1]["German Reichsmark"], 50);
    assert.deepEqual(loaded_reich.accounts[next], {});

    const loaded_alpen = loaded.banks["Alpen Kreditbank"];
    assert.deepEqual(loaded_alpen.currencies_accepted, []);
    assert.deepEqual(loaded_alpen.commodities_accepted, []);
    assert.deepEqual(loaded_alpen.factions_accepted, []);

    const loaded_volks = loaded.banks["Volksbank"];
    assert.deepEqual(loaded_volks.commodities_accepted, ["fuel", "grain"]);
    assert.deepEqual(loaded.banks["Gosbank"].commodities_accepted, []);
    assert.deepEqual(loaded.banks["Gosbank"].currencies_accepted, ["Soviet Ruble", "Soviet Military Script"]);
    assert.deepEqual(loaded.banks["Gosbank"].factions_accepted, ["soviet"]);

    let loaded_square = loaded.map_squares[0];
    for (let i = 0; i < loaded.map_squares.length; i++) {
        if (loaded.map_squares[i].name === "A0") {
            loaded_square = loaded.map_squares[i];
        }
    }
    let crate = null;
    let barrel = null;
    for (let i = 0; i < loaded_square.map_objects.length; i++) {
        const obj = loaded_square.map_objects[i];
        if (obj.world_builder_identity === "crate") {
            crate = obj;
        }
        if (obj.world_builder_identity === "barrel") {
            barrel = obj;
        }
    }
    assert.ok(crate !== null);
    assert.deepEqual(crate.inventory, []);
    assert.equal(crate.rotation, 40);
    assert.deepEqual(crate.world_coords, [10, -20]);
    assert.ok(barrel !== null);
    assert.deepEqual(barrel.inventory, ["bandage", "beer"]);
    assert.equal(barrel.rotation, 0);
});

test("convert_world_objects_to_map_objects keeps rotation", () => {
    const map_square: any = { map_objects: [new MapObject("old", "old", [0, 0], 9, [])] };
    const world = {
        world_areas: [
            {
                area_type: "town",
                name: "town",
                world_coords: [1, 2],
                rotation_angle: 25,
            },
            {
                area_type: "airport",
                name: "field",
                world_coords: [3, 4],
            },
            {
                area_type: "dynamic",
                name: "east",
                world_coords: [5000, 0],
                rotation_angle: 90,
            },
        ],
        grid_manager: {
            get_all_objects(): any[] {
                return [
                    {
                        no_save: false,
                        world_builder_identity: "crate",
                        name: "crate",
                        world_coords: [8, 9],
                        rotation_angle: 40,
                        ai: { inventory: [{ world_builder_identity: "bandage" }] },
                    },
                    {
                        no_save: false,
                        world_builder_identity: "barrel",
                        name: "barrel",
                        world_coords: [5, 6],
                        rotation_angle: null,
                        ai: {},
                    },
                    {
                        no_save: true,
                        world_builder_identity: "spark",
                        name: "spark",
                        world_coords: [0, 0],
                        rotation_angle: 12,
                        ai: {},
                    },
                ];
            },
        },
    };

    world_builder.convert_world_objects_to_map_objects(world, map_square);

    const by_name: Record<string, any> = {};
    for (let i = 0; i < map_square.map_objects.length; i++) {
        const obj = map_square.map_objects[i];
        by_name[obj.world_builder_identity + ":" + obj.name] = obj;
    }
    assert.equal(by_name["old:old"], undefined);
    assert.equal(by_name["world_area_town:town"].rotation, 25);
    assert.equal(by_name["world_area_airport:field"].rotation, 0);
    assert.equal(by_name["world_area_dynamic:east"], undefined);
    assert.equal(by_name["crate:crate"].rotation, 40);
    assert.deepEqual(by_name["crate:crate"].inventory, ["bandage"]);
    assert.equal(by_name["barrel:barrel"].rotation, 0);
    assert.equal(by_name["spark:spark"], undefined);
});

test("generate_initial_map_features works for map sizes other than 12", () => {
    const dir = temp_dir();
    const sizes = [2, 5, 12];
    for (let s = 0; s < sizes.length; s++) {
        const map_size = sizes[s];
        const east_letter = COLUMN_LETTERS[map_size - 1];
        const sm = new_map(path.join(dir, "map_" + map_size + ".sqlite"), map_size);
        sm.generate_initial_map_features();

        let west_count = 0;
        let east_count = 0;
        let west_airport = false;
        let east_airport = false;
        for (let i = 0; i < sm.map_squares.length; i++) {
            const square = sm.map_squares[i];
            if (square.name[0] === "A") {
                west_count += 1;
                assert.equal(square.map_control, "german");
                assert.equal(square.image_index, 2);
                if (square.airport) {
                    west_airport = true;
                }
            }
            if (square.name[0] === east_letter) {
                east_count += 1;
                assert.equal(square.map_control, "soviet");
                assert.equal(square.image_index, 1);
                if (square.airport) {
                    east_airport = true;
                }
            }
        }
        assert.equal(west_count, map_size);
        assert.equal(east_count, map_size);
        assert.equal(west_airport, true);
        assert.equal(east_airport, true);
    }
});

test("initial civilians and map_generator use registered civilian identities", () => {
    assert.equal(typeof OBJECT_REGISTRY["civilian_big_cheese"], "function");
    assert.equal(typeof OBJECT_REGISTRY["civilian_shovel_man"], "function");
    assert.equal(OBJECT_REGISTRY["big_cheese"], undefined);
    assert.equal(OBJECT_REGISTRY["shovel_man"], undefined);

    const sm = new StrategicMap(null);
    const square = new MapSquare("A0", [0, 0]);
    sm.map_squares = [square];
    sm.generate_initial_civilians();
    const ids = [];
    for (let i = 0; i < square.map_objects.length; i++) {
        ids.push(square.map_objects[i].world_builder_identity);
    }
    ids.sort();
    assert.deepEqual(ids, ["civilian_big_cheese", "civilian_shovel_man"]);

    let saw_cheese = false;
    let saw_shovel = false;
    for (let i = 0; i < 500 && (saw_cheese === false || saw_shovel === false); i++) {
        const civs = map_generator.generate_civilians([]);
        for (let c = 0; c < civs.length; c++) {
            const identity = civs[c].world_builder_identity;
            assert.notEqual(identity, "big_cheese");
            assert.notEqual(identity, "shovel_man");
            if (identity === "civilian_big_cheese") {
                saw_cheese = true;
            }
            if (identity === "civilian_shovel_man") {
                saw_shovel = true;
            }
        }
    }
    assert.equal(saw_cheese, true);
    assert.equal(saw_shovel, true);
});

test("none and contested defenders are handled, single factions still hold areas", () => {
    const factions = ["german", "soviet", "american", "none", "contested"];
    for (let i = 0; i < factions.length; i++) {
        const faction = factions[i];
        const world = battle_world();
        const log_at = log.data_log.length;
        world_builder.load_world(world, town_map_objects(), faction);
        const notes = [];
        for (let n = log_at; n < log.data_log.length; n++) {
            notes.push(log.data_log[n]["data"]);
        }

        assert.equal(world.world_areas.length, 6);
        if (faction === "german" || faction === "soviet" || faction === "american") {
            assert.deepEqual(controlled_names(world, faction), ["west village", "east village"]);
            for (const other of ["german", "soviet", "american"]) {
                if (other !== faction) {
                    assert.deepEqual(controlled_names(world, other), []);
                }
            }
            assert.ok(notes.indexOf(faction + " is defending.") !== -1);
        } else if (faction === "none") {
            assert.deepEqual(controlled_names(world, "german"), []);
            assert.deepEqual(controlled_names(world, "soviet"), []);
            assert.deepEqual(controlled_names(world, "american"), []);
            assert.ok(notes.indexOf("none: no faction is defending.") !== -1);
        } else {
            assert.deepEqual(controlled_names(world, "german"), []);
            assert.deepEqual(controlled_names(world, "soviet"), []);
            assert.deepEqual(controlled_names(world, "american"), []);
            assert.ok(notes.indexOf("contested: neither faction starts in control.") !== -1);
        }
    }

    const empty = battle_world();
    world_builder.load_world(empty, [], "german");
    assert.deepEqual(controlled_names(empty, "german"), []);

    const seen = new Set<string>();
    const square = { name: "B1", map_objects: ["kept"] };
    const calls: any[] = [];
    const sm = new StrategicMap({
        load_world: (spawn: any, name: any, objects: any, defender: any) => {
            calls.push([spawn, name, objects, defender]);
        },
    });
    for (let i = 0; i < 200; i++) {
        sm.load_world(square, "soviet");
    }
    for (let i = 0; i < calls.length; i++) {
        assert.equal(calls[i][0], "soviet");
        assert.equal(calls[i][1], "B1");
        assert.equal(calls[i][2], square.map_objects);
        seen.add(calls[i][3]);
        assert.ok(world_builder.CAMPAIGN_DEFENDING_FACTIONS.indexOf(calls[i][3]) !== -1);
    }
    const rolled = Array.from(seen).sort();
    const expected = world_builder.CAMPAIGN_DEFENDING_FACTIONS.slice().sort();
    assert.deepEqual(rolled, expected);
    assert.deepEqual(expected, ["contested", "german", "none", "soviet"]);
});

test("generate_map_area_rail_yard logs its own name", () => {
    const log_at = log.data_log.length;
    const objects = map_generator.generate_map_area_rail_yard([10, 20], "rail_yard");
    assert.ok(objects.length >= 1);
    const added = [];
    for (let i = log_at; i < log.data_log.length; i++) {
        added.push(log.data_log[i]["data"]);
    }
    assert.ok(added.indexOf("map_generator.generate_map_area_rail_yard: not implemented") !== -1);
    for (let i = 0; i < added.length; i++) {
        assert.equal(added[i].indexOf("world_builder.generate_world_area_rail_yard"), -1);
    }
});
