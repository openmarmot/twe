/**
 * World weather: month, temperature, wind, windsocks, and save/load.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { GameMenu } from "../code/engine/game_menu.js";
import * as log from "../code/engine/log.js";
import { StrategicMap } from "../code/engine/strategic_map.js";
import * as weather from "../code/engine/weather.js";
import { World } from "../code/engine/world.js";
import * as world_builder from "../code/engine/world_builder.js";
import * as random from "../code/ts_compat/random.js";
import { sqlite_connect } from "../code/ts_compat/io.js";

const temps: string[] = [];

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
    for (let i = 0; i < temps.length; i++) {
        fs.rmSync(temps[i], { recursive: true, force: true });
    }
});

function temp_dir(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "twe-weather-"));
    temps.push(dir);
    return dir;
}

test("random weather stays inside month, temperature, and wind ranges", () => {
    for (let month = 1; month <= 12; month++) {
        const range = weather.month_temperature_range(month);
        for (let n = 0; n < 40; n++) {
            const rolled = weather.roll_weather({ "month": month });
            assert.equal(rolled.month, month);
            assert.ok(
                rolled.temperature_c >= range[0] && rolled.temperature_c <= range[1],
                "month " + month + " temperature " + rolled.temperature_c
            );
            assert.ok(rolled.wind_direction_deg >= 0 && rolled.wind_direction_deg <= 359);
            assert.ok(
                rolled.wind_speed_kmh >= weather.WIND_SPEED_KMH_MIN
                && rolled.wind_speed_kmh <= weather.WIND_SPEED_KMH_MAX
            );
        }
    }
    for (let n = 0; n < 80; n++) {
        const rolled = weather.roll_weather();
        assert.ok(rolled.month >= 1 && rolled.month <= 12);
        const range = weather.month_temperature_range(rolled.month);
        assert.ok(rolled.temperature_c >= range[0] && rolled.temperature_c <= range[1]);
        assert.equal(Number.isInteger(rolled.temperature_c), true);
    }
});

test("January and July temperature tables match the climate notes", () => {
    assert.deepEqual(weather.MONTH_TEMPERATURE_C[0], [-20, 0]);
    assert.deepEqual(weather.MONTH_TEMPERATURE_C[6], [15, 30]);
    random.seed(382);
    for (let n = 0; n < 30; n++) {
        const jan = weather.roll_weather({ "month": 1 });
        assert.ok(jan.temperature_c >= -20 && jan.temperature_c <= 0);
        const jul = weather.roll_weather({ "month": 7 });
        assert.ok(jul.temperature_c >= 15 && jul.temperature_c <= 30);
    }
});

test("quick battle roll includes stable weather for that battle", () => {
    const forces = world_builder.roll_quick_battle_forces("1");
    assert.ok(forces.month >= 1 && forces.month <= 12);
    const range = weather.month_temperature_range(forces.month);
    assert.ok(forces.temperature_c >= range[0] && forces.temperature_c <= range[1]);
    assert.ok(forces.wind_direction_deg >= 0 && forces.wind_direction_deg <= 359);
    assert.ok(forces.wind_speed_kmh >= 0 && forces.wind_speed_kmh <= 40);

    const again = weather.roll_weather(forces);
    assert.equal(again.month, forces.month);
    assert.equal(again.temperature_c, forces.temperature_c);
    assert.equal(again.wind_direction_deg, forces.wind_direction_deg);
    assert.equal(again.wind_speed_kmh, forces.wind_speed_kmh);
});

test("windsock rotation points the sock downwind", () => {
    const cases = [
        [0, 90],
        [90, 0],
        [180, 270],
        [270, 180],
        [45, 45],
    ];
    for (let i = 0; i < cases.length; i++) {
        const from_deg = cases[i][0];
        const rotation = weather.windsock_rotation_deg(from_deg);
        assert.equal(rotation, cases[i][1], "wind from " + from_deg);
        const downwind = (from_deg + 180) % 360;
        assert.equal(
            weather.sock_points_game_deg(rotation),
            downwind,
            "sock downwind for " + from_deg
        );
    }

    const world = new World();
    weather.apply_weather(world, {
        "month": 1,
        "temperature_c": -8,
        "wind_direction_deg": 0,
        "wind_speed_kmh": 18,
    });
    const sock = world_builder.spawn_object(world, [0, 0], "windsock", true);
    world.process_add_remove_queue();
    weather.apply_weather_objects(world);
    assert.equal(sock.rotation_angle, 90);
    weather.apply_weather(world, {
        "month": 1,
        "temperature_c": -8,
        "wind_direction_deg": 270,
        "wind_speed_kmh": 12,
    });
    assert.equal(sock.rotation_angle, 180);
});

test("landing T stem points into the wind", () => {
    assert.equal(weather.landing_t_rotation_deg(180), 0);
    assert.equal(weather.landing_t_rotation_deg(0), 180);
    assert.equal(weather.landing_t_rotation_deg(90), 270);
});

test("weather text names the month, temperature, and wind", () => {
    const sample = {
        "month": 1,
        "temperature_c": -8,
        "wind_direction_deg": 315,
        "wind_speed_kmh": 18,
    };
    assert.equal(weather.format_month_line(sample), "Month: January");
    assert.equal(weather.format_temperature_line(sample), "Temperature: -8 °C (18 °F)");
    assert.equal(weather.compass_name_from_game_deg(315), "NE");
    // Game 315 is compass 45, which is NE. A northwest wind is game 45.
    const nw = {
        "month": 7,
        "temperature_c": 22,
        "wind_direction_deg": 45,
        "wind_speed_kmh": 18,
    };
    assert.equal(weather.format_wind_line(nw), "Wind: from NW, 18 km/h");
    assert.equal(weather.format_wind_line({
        "month": 7, "temperature_c": 20, "wind_direction_deg": 0, "wind_speed_kmh": 0,
    }), "Wind: calm");
    const facts = weather.format_weather_facts(nw);
    assert.deepEqual(facts, [
        "Month: July",
        "Temperature: 22 °C (72 °F)",
        "Wind: from NW, 18 km/h",
    ]);
});

test("force selection screen lists month, temperature, and wind", () => {
    const menu = new GameMenu({
        "screen_size": [1280, 720],
        briefing_layout(_banner: any, _footer: any): any {
            return { "page_size": 24 };
        },
    });
    menu.player_spawn_faction = "german";
    menu.quick_battle_option = "1";
    menu.quick_forces = {
        "year": 1944,
        "map_areas": ["town"],
        "defending_faction": "german",
        "squads": ["German 1944 Rifle"],
        "reinforcement_squads": [],
        "german_budget": 2500,
        "soviet_budget": 3000,
        "month": 7,
        "temperature_c": 22,
        "wind_direction_deg": 45,
        "wind_speed_kmh": 18,
    };
    menu.quick_battle_draw_briefing();
    const facts = menu.quick_columns.banner.facts;
    assert.ok(facts.indexOf("Month: July") !== -1);
    assert.ok(facts.indexOf("Temperature: 22 °C (72 °F)") !== -1);
    assert.ok(facts.indexOf("Wind: from NW, 18 km/h") !== -1);
});

test("campaign save and load keep map weather", () => {
    const dir = temp_dir();
    const save_path = path.join(dir, "campaign.sqlite");
    const sm = new StrategicMap(null);
    sm.map_size = 2;
    sm.save_file_name = save_path;
    sm.create_new_save_file();
    sm.create_map_squares();
    sm.create_banks();
    sm.create_strategic_ai();
    const square = sm.map_squares[0];
    weather.write_weather(square, {
        "month": 2,
        "temperature_c": -11,
        "wind_direction_deg": 270,
        "wind_speed_kmh": 24,
    });
    square.weather_saved = true;
    sm.save_everything();

    const loaded = new StrategicMap(null);
    loaded.map_size = 2;
    loaded.load_campaign_from_save(save_path);
    let found = null;
    for (let i = 0; i < loaded.map_squares.length; i++) {
        if (loaded.map_squares[i].name === square.name) {
            found = loaded.map_squares[i];
        }
    }
    assert.ok(found);
    assert.equal(found.month, 2);
    assert.equal(found.temperature_c, -11);
    assert.equal(found.wind_direction_deg, 270);
    assert.equal(found.wind_speed_kmh, 24);
});

test("older campaign saves without weather still load", () => {
    const dir = temp_dir();
    const save_path = path.join(dir, "old.sqlite");
    const sm = new StrategicMap(null);
    sm.map_size = 2;
    sm.save_file_name = save_path;
    sm.create_new_save_file();
    sm.create_map_squares();
    sm.create_banks();
    sm.create_strategic_ai();
    sm.save_everything();

    const conn = sqlite_connect(save_path);
    conn.cursor().execute("DROP TABLE world_weather;");
    conn.commit();
    conn.close();

    const loaded = new StrategicMap(null);
    loaded.map_size = 2;
    loaded.load_campaign_from_save(save_path);
    const square = loaded.map_squares[0];
    assert.ok(square.month >= 1 && square.month <= 12);
    const range = weather.month_temperature_range(square.month);
    assert.ok(square.temperature_c >= range[0] && square.temperature_c <= range[1]);
    assert.ok(square.wind_direction_deg >= 0 && square.wind_direction_deg <= 359);
});
