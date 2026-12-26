/**
 * Historical accuracy fixes for issues #307, #308, #311, and #312.
 *
 * Squad crew counts, vehicle seats, the 5 cm KwK 39 L/60 gun, and
 * Panzerfaust / Panzerschreck projectile rows. Also checks that
 * data.sqlite and game_data.ts stay in sync.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { after, test } from "node:test";

import * as log from "../code/engine/log.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import {
    names,
    projectile_data,
    scenario_data,
    squad_data,
} from "../code/data/game_data.js";
import * as penetration from "../code/engine/penetration_calculator.js";

const DB = "code/data/data.sqlite";

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
});

function squad_by_name(name: string): any {
    for (let i = 0; i < squad_data.length; i++) {
        if (squad_data[i].name === name) {
            return squad_data[i];
        }
    }
    return null;
}

function crew_count(members: string): number {
    const parts = String(members).split(",");
    let count = 0;
    for (let i = 0; i < parts.length; i++) {
        const identity = parts[i].trim();
        if (identity.indexOf("afv_crew") !== -1) {
            count += 1;
        }
    }
    return count;
}

function spawn_vehicle(kind: string): any {
    const world = new World();
    return world_builder.spawn_object(world, [0, 0], kind, false);
}

function projectile_by_name(name: string): any {
    for (let i = 0; i < projectile_data.length; i++) {
        if (projectile_data[i].name === name) {
            return projectile_data[i];
        }
    }
    return null;
}

function sqlite_rows(table: string): Record<string, any>[] {
    const db = new DatabaseSync(DB);
    const raw = db.prepare("SELECT * FROM " + table).all() as Record<string, any>[];
    db.close();
    const out: Record<string, any>[] = [];
    for (let i = 0; i < raw.length; i++) {
        const row = raw[i];
        const item: Record<string, any> = {};
        const keys = Object.keys(row);
        for (let k = 0; k < keys.length; k++) {
            const key = keys[k];
            if (key === "id") {
                continue;
            }
            let value = row[key];
            if (typeof value === "bigint") {
                value = Number(value);
            }
            item[key] = value;
        }
        out.push(item);
    }
    return out;
}

test("Sd.Kfz. 234 and 251 squad crew counts match seats (#307)", () => {
    const cases: [string, string, number][] = [
        ["German Sd.kfz.234/1", "german_sd_kfz_234/1", 4],
        ["German Sd.kfz.234/2", "german_sd_kfz_234/2", 4],
        ["German Sd.kfz.251/23", "german_sd_kfz_251/23", 4],
        ["German Sd.kfz.251/22", "german_sd_kfz_251/22", 4],
        ["German Sd.kfz.251/21", "german_sd_kfz_251/21", 5],
        ["German Sd.kfz.251/21 15mm", "german_sd_kfz_251/21_15", 5],
    ];
    for (let i = 0; i < cases.length; i++) {
        const [squad_name, vehicle_id, expected] = cases[i];
        const squad = squad_by_name(squad_name);
        assert.ok(squad, squad_name);
        assert.equal(crew_count(squad.members), expected, squad_name);
        const vehicle = spawn_vehicle(vehicle_id);
        assert.equal(vehicle.ai.vehicle_crew.length, expected, vehicle_id);
    }
});

test("Panzer IV Ausf G/H and T-34-85 squads have 5 crew (#308)", () => {
    const cases: [string, string][] = [
        ["German Panzer IV Ausf G", "german_panzer_iv_ausf_g"],
        ["German Panzer IV Ausf H", "german_panzer_iv_ausf_h"],
        ["German Panzer IV Ausf J", "german_panzer_iv_ausf_j"],
        ["Soviet T34-85", "soviet_t34_85"],
    ];
    for (let i = 0; i < cases.length; i++) {
        const [squad_name, vehicle_id] = cases[i];
        const squad = squad_by_name(squad_name);
        assert.ok(squad, squad_name);
        assert.equal(crew_count(squad.members), 5, squad_name);
        const vehicle = spawn_vehicle(vehicle_id);
        assert.equal(vehicle.ai.vehicle_crew.length, 5, vehicle_id);
    }
});

test("5cm_kwk39_l60 is a single-shot tank gun (#311)", () => {
    const world = new World();
    const gun = world_builder.spawn_object(world, [0, 0], "5cm_kwk39_l60", false);
    const reference = world_builder.spawn_object(world, [0, 0], "75mm_kwk40_l48", false);
    assert.equal(gun.ai.rate_of_fire, 1);
    assert.equal(gun.ai.type, "cannon");
    assert.equal(gun.ai.reload_speed, 15);
    assert.equal(reference.ai.rate_of_fire, 1);
    assert.equal(reference.ai.type, "cannon");
    assert.equal(typeof reference.ai.reload_speed, "number");
    assert.notEqual(gun.ai.rate_of_fire, 0.13);
});

test("Panzerfaust and Panzerschreck projectile values (#312)", () => {
    const faust_60 = projectile_by_name("panzerfaust_60");
    const faust_100 = projectile_by_name("panzerfaust_100");
    const faust_60_heat = projectile_by_name("panzerfaust_60_HEAT");
    const faust_100_heat = projectile_by_name("panzerfaust_100_HEAT");
    const schreck = projectile_by_name("panzerschreck");
    const schreck_heat = projectile_by_name("panzerschreck_HEAT");

    assert.equal(faust_60.diameter, 149);
    assert.equal(faust_100.diameter, 149);
    assert.equal(faust_60_heat["0"], 200);
    assert.equal(faust_60_heat["500"], 200);
    assert.equal(faust_100_heat["0"], 200);
    assert.equal(faust_100_heat["500"], 200);
    assert.equal(schreck.diameter, 88);
    assert.equal(schreck_heat.diameter, 88);

    assert.equal(penetration.projectile_data["panzerfaust_100"].diameter, 149);
    assert.equal(penetration.projectile_data["panzerfaust_100_HEAT"]["0"], 200);
    assert.equal(penetration.projectile_data["panzerschreck"].diameter, 88);
});

test("data.sqlite matches game_data.ts", () => {
    assert.deepEqual(sqlite_rows("names"), names);
    assert.deepEqual(sqlite_rows("projectile_data"), projectile_data);
    assert.deepEqual(sqlite_rows("squad_data"), squad_data);
    assert.deepEqual(sqlite_rows("scenario_data"), scenario_data);
});
