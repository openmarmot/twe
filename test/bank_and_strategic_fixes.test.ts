/**
 * Fixes for issues #253 and #263.
 *
 * A bank starts with a holdings dict and a second currency does not replace
 * the first. Strategic movement penalizes an outnumbered square, moves only
 * humans and vehicles, returns 0 friendlies for an unknown faction, and the
 * placement and purchase loops stop instead of spinning or overspending.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import { AIBank } from "../code/ai/ai_bank.js";
import { AIFactionStrategic } from "../code/ai/ai_faction_strategic.js";
import { AIFactionTactical } from "../code/ai/ai_faction_tactical.js";
import { MapSquare } from "../code/engine/map_square.js";
import * as world_builder from "../code/engine/world_builder.js";

const REICHSMARK = "German Reichsmark";
const RUBLE = "Soviet Ruble";
const USD = "US Dollar";

function square(extra: Record<string, any> = {}): any {
    return Object.assign({
        map_control: "neutral",
        hostile_count: 0,
        rail_yard: false,
        airport: false,
        town: false,
        map_objects: [],
        german_count: 0,
        soviet_count: 0,
        american_count: 0,
        civilian_count: 0,
        north: null,
        south: null,
        east: null,
        west: null,
    }, extra);
}

function with_squads(data: Record<string, any>, run: () => void): void {
    // squad_data is an exported let. importers can mutate the object, not rebind it.
    const saved: Record<string, any> = {};
    const previous = Object.keys(world_builder.squad_data);
    for (let i = 0; i < previous.length; i++) {
        const key = previous[i];
        saved[key] = world_builder.squad_data[key];
        delete world_builder.squad_data[key];
    }
    const names = Object.keys(data);
    for (let i = 0; i < names.length; i++) {
        world_builder.squad_data[names[i]] = data[names[i]];
    }
    try {
        run();
    } finally {
        const now = Object.keys(world_builder.squad_data);
        for (let i = 0; i < now.length; i++) {
            delete world_builder.squad_data[now[i]];
        }
        const restore = Object.keys(saved);
        for (let i = 0; i < restore.length; i++) {
            world_builder.squad_data[restore[i]] = saved[restore[i]];
        }
    }
}

function tactical(faction: string): AIFactionTactical {
    const ai = Object.create(AIFactionTactical.prototype) as AIFactionTactical;
    ai.faction = faction;
    return ai;
}

test("a new bank has currency holdings and accepts a deposit", () => {
    const bank = new AIBank();
    assert.equal(typeof bank.currencies, "object");
    assert.ok(bank.currencies !== null);
    assert.equal(bank.currencies[REICHSMARK], 0);
    assert.equal(bank.currencies[RUBLE], 0);
    assert.equal(bank.currencies[USD], 0);

    bank.currencies_accepted = [REICHSMARK, USD, RUBLE];
    const account = bank.create_account();
    const accepted = bank.deposit(account, REICHSMARK, 100);
    assert.deepEqual(accepted, [true, "Deposit Accepted"]);
    assert.equal(bank.accounts[account][REICHSMARK], 100);
    assert.equal(bank.currencies[REICHSMARK], 100);
});

test("a second currency is added and a withdrawl leaves the other balance", () => {
    const bank = new AIBank();
    bank.currencies_accepted = [REICHSMARK, USD, RUBLE];
    const account = bank.create_account();

    assert.deepEqual(bank.deposit(account, REICHSMARK, 100), [true, "Deposit Accepted"]);
    assert.deepEqual(bank.deposit(account, USD, 40), [true, "Deposit Accepted"]);
    assert.deepEqual(bank.deposit(account, REICHSMARK, 25), [true, "Deposit Accepted"]);

    assert.equal(bank.accounts[account][REICHSMARK], 125);
    assert.equal(bank.accounts[account][USD], 40);
    assert.equal(bank.currencies[REICHSMARK], 125);
    assert.equal(bank.currencies[USD], 40);
    assert.equal(bank.currencies[RUBLE], 0);

    const withdrawn = bank.withdrawl(account, USD, 15);
    assert.deepEqual(withdrawn, [true, "The withdrawl has completed"]);
    assert.equal(bank.accounts[account][USD], 25);
    assert.equal(bank.accounts[account][REICHSMARK], 125);
    assert.equal(bank.currencies[USD], 25);
    assert.equal(bank.currencies[REICHSMARK], 125);

    const missing = bank.withdrawl(account, RUBLE, 1);
    assert.equal(missing[0], false);
    assert.equal(bank.accounts[account][REICHSMARK], 125);
    assert.equal(bank.accounts[account][USD], 25);

    bank.currencies[REICHSMARK] = 0;
    const dry = bank.withdrawl(account, REICHSMARK, 10);
    assert.equal(dry[0], false);
    assert.equal(bank.accounts[account][REICHSMARK], 125);
    assert.equal(bank.accounts[account][USD], 25);
});

test("evaluate_neighbor penalizes a move that would be outnumbered", () => {
    const ai = new AIFactionStrategic({ map_squares: [] }, "german");
    const current = square({ german_count: 6 });
    const town = square({
        town: true,
        german_count: 0,
        soviet_count: 21,
        american_count: 0,
    });

    const scored = ai.evaluate_neighbor(current, town);
    // resource 0.8, then -1 for being outnumbered. the old -= -1 scored 1.8.
    assert.ok(Math.abs(scored[0] - (0.8 - 1)) < 1e-9);
    assert.ok(scored[0] < 1.8);

    const open = square({
        town: true,
        german_count: 0,
        soviet_count: 0,
        american_count: 0,
    });
    current.east = open;
    const east = ai.evaluate_neighbor(current, open);
    assert.ok(Math.abs(east[0] - (0.8 + 3 + 1.5)) < 1e-9);
    assert.equal(east[1], 3);
});

test("strategic movement moves soldiers and vehicles and leaves equipment", () => {
    const from = square({ map_control: "german", german_count: 4 });
    const to = square({ town: true });
    from.east = to;
    const fuel = { world_builder_identity: "german_fuel_can" };
    const rations = { world_builder_identity: "german_field_rations" };
    const turret = { world_builder_identity: "german_8cm_mortar_turret" };
    const soldier = { world_builder_identity: "german_soldier" };
    const kubel = { world_builder_identity: "german_kubelwagen" };
    from.map_objects = [fuel, rations, turret, soldier, kubel];

    const ai = new AIFactionStrategic({ map_squares: [from, to] }, "german");
    ai.squares_owned = [from];
    ai.move_units();

    assert.equal(from.map_objects.indexOf(fuel) !== -1, true);
    assert.equal(from.map_objects.indexOf(rations) !== -1, true);
    assert.equal(from.map_objects.indexOf(turret) !== -1, true);
    assert.equal(to.map_objects.indexOf(soldier) !== -1, true);
    assert.equal(to.map_objects.indexOf(kubel) !== -1, true);
    assert.equal(to.map_objects.length, 2);

    const counted = new MapSquare("east", [0, 0]);
    counted.map_objects = [fuel, rations, turret, soldier, kubel];
    counted.update_map_control();
    assert.equal(counted.german_count, 2);
    assert.equal(counted.map_control, "german");

    const cans = new MapSquare("depot", [1, 0]);
    cans.map_objects = [fuel, rations];
    cans.update_map_control();
    assert.equal(cans.german_count, 0);
    assert.equal(cans.map_control, "neutral");

    const placeholder = new MapSquare("west", [2, 0]);
    placeholder.map_objects = [{ world_builder_identity: "american_rifleman" }];
    placeholder.update_map_control();
    assert.equal(placeholder.american_count, 1);
    assert.equal(placeholder.map_control, "american");
});

test("get_area_friendly_count returns 0 for an unknown faction", () => {
    const area = {
        german_count: 4,
        soviet_count: 2,
        american_count: 1,
    };
    const unknown = tactical("martian");
    assert.equal(unknown.get_area_friendly_count(area), 0);
    assert.equal(unknown.get_area_enemy_count(area), 0);

    assert.equal(tactical("german").get_area_friendly_count(area), 4);
    assert.equal(tactical("soviet").get_area_friendly_count(area), 2);
    assert.equal(tactical("american").get_area_friendly_count(area), 1);
    assert.equal(tactical("civilian").get_area_friendly_count(area), 0);
    assert.equal(tactical("german").get_area_enemy_count(area), 3);
});

test("set_initial_units stops when the faction owns no squares", { timeout: 2000 }, () => {
    const enemy = square({ map_control: "soviet" });
    const ai = new AIFactionStrategic({ map_squares: [enemy] }, "german");
    const squads = ["Rifle", "Rifle", "Rifle"];
    ai.set_initial_units(squads);
    assert.deepEqual(squads, ["Rifle", "Rifle", "Rifle"]);
    assert.equal(enemy.map_objects.length, 0);
    assert.equal(ai.squares_owned.length, 0);

    const empty = new AIFactionStrategic({ map_squares: [] }, "german");
    const leftover = ["Rifle"];
    empty.set_initial_units(leftover);
    assert.deepEqual(leftover, ["Rifle"]);
});

test("set_initial_units still places squads on owned squares", () => {
    with_squads({
        "Rifle": {
            faction: "german",
            cost: 10,
            members: "german_soldier",
        },
    }, () => {
        const owned = square({ map_control: "german" });
        const ai = new AIFactionStrategic({ map_squares: [owned] }, "german");
        const squads = ["Rifle", "Rifle"];
        ai.set_initial_units(squads);
        assert.equal(squads.length, 0);
        assert.equal(owned.map_objects.length, 2);
        assert.equal(owned.map_objects[0].world_builder_identity, "german_soldier");
        assert.equal(owned.map_objects[1].world_builder_identity, "german_soldier");
    });
});

test("buy_and_place_units stays inside the budget", () => {
    with_squads({
        "Rifle": {
            faction: "german",
            cost: 60,
            members: "german_soldier",
        },
    }, () => {
        const yard = square({ map_control: "german", rail_yard: true });
        const ai = new AIFactionStrategic({ map_squares: [yard] }, "german");
        ai.update_map_square_data();
        ai.buy_and_place_units(100);
        assert.equal(yard.map_objects.length, 1);
        assert.equal(yard.map_objects[0].world_builder_identity, "german_soldier");
    });
});

test("buy_and_place_units skips non-positive costs and does not overshoot", { timeout: 2000 }, () => {
    with_squads({
        "Free": {
            faction: "german",
            cost: 0,
            members: "german_mp40",
        },
        "Refund": {
            faction: "german",
            cost: -5,
            members: "german_kar98k",
        },
        "Paid": {
            faction: "german",
            cost: 40,
            members: "german_soldier",
        },
        "Heavy": {
            faction: "german",
            cost: 30,
            members: "german_kubelwagen",
        },
    }, () => {
        const yard = square({ map_control: "german", rail_yard: true });
        const ai = new AIFactionStrategic({ map_squares: [yard] }, "german");
        ai.update_map_square_data();
        ai.buy_and_place_units(50);

        let soldiers = 0;
        let kubels = 0;
        let other = 0;
        for (let i = 0; i < yard.map_objects.length; i++) {
            const identity = yard.map_objects[i].world_builder_identity;
            if (identity === "german_soldier") {
                soldiers += 1;
            } else if (identity === "german_kubelwagen") {
                kubels += 1;
            } else {
                other += 1;
            }
        }
        const spent = soldiers * 40 + kubels * 30;
        assert.equal(other, 0);
        assert.ok(spent > 0);
        assert.ok(spent <= 50);
        assert.ok(spent + 30 > 50);
    });
});

test("buy_and_place_units stops when every squad costs nothing", { timeout: 2000 }, () => {
    with_squads({
        "Free": {
            faction: "german",
            cost: 0,
            members: "german_mp40",
        },
        "Refund": {
            faction: "german",
            cost: -5,
            members: "german_kar98k",
        },
    }, () => {
        const broke = square({ map_control: "german", rail_yard: true });
        const zero = new AIFactionStrategic({ map_squares: [broke] }, "german");
        zero.update_map_square_data();
        zero.buy_and_place_units(100);
        assert.equal(broke.map_objects.length, 0);
    });
});
