/**
 * Chunk 5D phase 2. The dev tools draw through the canvas pygame shim,
 * and the browser SQL path only accepts SELECT / PRAGMA query_only.
 */

import assert from "node:assert/strict";
import { spawn, ChildProcess } from "node:child_process";
import fs from "node:fs";
import { after, test } from "node:test";

import { main as query_check_main } from "../code/data/query_check.js";
import * as log from "../code/engine/log.js";
import { ImageTool } from "../code/tools/image_tool.js";
import {
    ProjectileReview,
    SCREEN_W as PROJECTILE_W,
    load_projectiles,
} from "../code/tools/projectile_data_tool.js";
import {
    SCREEN_H as SQUAD_H,
    SCREEN_W as SQUAD_W,
    SquadReview,
    load_squads,
} from "../code/tools/squad_data_tool.js";
import * as shim from "../code/ts_compat/pygame_shim.js";
import { pygame } from "../code/ts_compat/tools_pygame.js";

const DB = "code/data/data.sqlite";
let server: ChildProcess | null = null;

after(() => {
    fs.rmSync(log.log_folder, { recursive: true, force: true });
    if (server) {
        server.kill();
        server = null;
    }
});

test("tool pygame is the canvas shim, callable the way Python calls it", () => {
    assert.equal(pygame.display, shim.display);
    assert.equal(pygame.draw, shim.draw);
    assert.equal(pygame.freetype, shim.freetype);
    assert.equal(pygame.init, shim.init);

    const rect = pygame.Rect(10, 20, 30, 40);
    assert.ok(rect instanceof shim.Rect);
    rect.height = 80;
    assert.equal(rect.x, 10);
    assert.equal(rect.y, 20);
    assert.equal(rect.top, 20);
    assert.equal(rect.h, 80);
    assert.equal(rect.bottom, 100);

    const grown = new shim.Rect(1, 2, 3, 4);
    grown.height = 9;
    assert.equal(grown.top, 2);
    assert.equal(grown.bottom, 11);
    assert.equal(grown.w, 3);

    const surface = pygame.Surface([12, 7], pygame.SRCALPHA);
    assert.ok(surface instanceof shim.Surface);
    assert.equal(surface.get_width(), 12);
    assert.equal(surface.get_height(), 7);
    assert.equal(surface._flags, pygame.SRCALPHA);
    const background = pygame.surface.Surface([4, 5]).convert();
    assert.equal(background.get_size()[0], 4);
    assert.equal(background.get_size()[1], 5);
    assert.equal(new shim.Surface([3, 4]).get_width(), 3);

    const clock = pygame.time.Clock();
    assert.equal(typeof clock.tick, "function");
    assert.equal(typeof new shim.time.Clock().tick, "function");

    const font = pygame.freetype.SysFont(null, 14);
    const named = pygame.freetype.SysFont(pygame.font.get_default_font(), 13);
    const pair = font.render("Kar98k", [20, 20, 20]);
    assert.equal(pair.length, 2);
    assert.ok(pair[0].get_width() >= 1);
    assert.ok(pair[1].height >= 1);
    assert.equal(typeof named.get_rect("A").width, "number");
    pygame.freetype.init();

    pygame.draw.rect(surface, [214, 226, 236], rect, 0, 5);
    pygame.draw.rect(surface, [0, 0, 0], [0, 0, 4, 4], 1, 3);
    pygame.draw.lines(surface, [10, 20, 30], false, [[0, 0], [4, 2], [8, 1]], 2);

    const failed = new pygame.error("transform");
    assert.ok(failed instanceof pygame.error);
    assert.equal(pygame.display.get_driver(), "dummy");

    assert.equal(pygame.TEXTINPUT, 771);
    assert.equal(pygame.MOUSEWHEEL, 1027);
    assert.equal(pygame.MOUSEBUTTONUP, 1026);
    assert.equal(pygame.MOUSEMOTION, 1024);
    assert.equal(pygame.KMOD_SHIFT, 3);
    assert.equal(pygame.KMOD_CTRL, 192);
    assert.equal(pygame.KMOD_META, 3072);
    assert.equal(pygame.K_PAGEUP, 1073741899);
    assert.equal(pygame.K_PAGEDOWN, 1073741902);
    assert.equal(pygame.K_HOME, 1073741898);
    assert.equal(pygame.K_END, 1073741901);
    assert.equal(pygame.K_KP_ENTER, 1073741912);
    assert.equal(pygame.SRCALPHA, 65536);
    assert.equal(pygame.DOUBLEBUF, shim.DOUBLEBUF);

    const wheel = new shim.event.Event(shim.MOUSEWHEEL, { x: 0, y: -1, pos: [3, 4] });
    assert.equal(wheel.y, -1);
    assert.equal(wheel.pos[0], 3);
    const typed = new shim.event.Event(shim.TEXTINPUT, { text: "a" });
    assert.equal(typed.text, "a");
    assert.equal(typed.mod, 0);

    pygame.key.set_repeat(400, 50);
    assert.equal(pygame.key.get_mods(), 0);
    pygame.key.set_repeat(0);
    assert.equal(pygame.key.get_mods(), 0);
});

test("squad and projectile tools render one frame on the shim", () => {
    const squads = load_squads(DB);
    assert.ok(squads.length > 0);
    const squad = new SquadReview(squads, true);
    squad.render();
    assert.equal(squad.screen.get_width(), SQUAD_W);
    assert.equal(squad.screen.get_height(), SQUAD_H);
    pygame.key.set_repeat(0);

    const rounds = load_projectiles(DB);
    assert.ok(rounds.length > 0);
    const review = new ProjectileReview(rounds, true);
    review.plot_toggle(rounds[0]["name"]);
    review.render();
    assert.equal(review.screen.get_width(), PROJECTILE_W);
    pygame.key.set_repeat(0);
});

test("image tool renders one frame of a vehicle", () => {
    const tool = new ImageTool([1200, 900]);
    assert.equal(tool.load_object_def("german_stug_iii_ausf_g"), true);
    tool.render();
    assert.equal(tool.screen.get_width(), 1200);
    assert.ok(tool.image_objects.length > 0);
    pygame.key.set_repeat(0);
});

test("query_check still reads projectile_data under Node", () => {
    const data = query_check_main(DB);
    const names = Object.keys(data);
    assert.ok(names.length > 10);
    const sample = data[names[0]];
    assert.equal(typeof sample, "object");
    assert.equal(Object.prototype.hasOwnProperty.call(sample, "name"), false);
    assert.ok("velocity" in sample);
});

test("read-only SQL guard and dev-server endpoint", async () => {
    const guard = await import(new URL("../../web/sql_guard.mjs", import.meta.url).href);
    assert.equal(guard.sql_allowed("SELECT * FROM squad_data"), true);
    assert.equal(guard.sql_allowed("  select name from squad_data where name=?"), true);
    assert.equal(guard.sql_allowed("PRAGMA query_only = ON"), true);
    assert.equal(guard.sql_allowed("pragma query_only=ON"), true);
    assert.equal(guard.sql_allowed("PRAGMA query_only"), true);
    assert.equal(guard.sql_allowed("PRAGMA query_only = OFF"), false);
    assert.equal(guard.sql_allowed("DELETE FROM squad_data"), false);
    assert.equal(guard.sql_allowed("INSERT INTO names (name) VALUES ('x')"), false);
    assert.equal(guard.sql_allowed("SELECT 1; DROP TABLE squad_data"), false);
    assert.equal(guard.sql_allowed("PRAGMA writable_schema = ON"), false);
    assert.equal(guard.sql_allowed("UPDATE squad_data SET name='x'"), false);

    const port = 18765;
    server = spawn(process.execPath, ["web/serve.mjs"], {
        env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
        stdio: ["ignore", "pipe", "pipe"],
    });
    let log = "";
    server.stdout.on("data", (chunk) => {
        log += String(chunk);
    });
    server.stderr.on("data", (chunk) => {
        log += String(chunk);
    });
    const base = "http://127.0.0.1:" + port;
    const started = Date.now();
    let up = false;
    while (!up) {
        if (server.exitCode !== null) {
            throw new Error("server exited\n" + log);
        }
        if (Date.now() - started > 8000) {
            throw new Error("server did not listen\n" + log);
        }
        try {
            const ping = await fetch(base + "/__files.json");
            up = ping.ok;
        } catch (_err) {
            up = false;
        }
        if (!up) {
            await new Promise((resolve) => setTimeout(resolve, 50));
        }
    }
    const ask = async (sql: string, params?: any[]) => {
        const response = await fetch(base + "/__sql", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sql: sql, params: params || [] }),
        });
        const text = await response.text();
        return { status: response.status, text: text };
    };

    const row = await ask("SELECT name FROM squad_data WHERE name=?", ["Civilian Small Group"]);
    assert.equal(row.status, 200, row.text);
    const body = JSON.parse(row.text);
    assert.deepEqual(body.columns, ["name"]);
    assert.deepEqual(body.rows, [["Civilian Small Group"]]);

    const pragma = await ask("PRAGMA query_only = ON");
    assert.equal(pragma.status, 200, pragma.text);

    const dropped = await ask("SELECT 1; DROP TABLE squad_data");
    assert.equal(dropped.status, 400);
    assert.match(dropped.text, /only SELECT/);

    const deleted = await ask("DELETE FROM squad_data");
    assert.equal(deleted.status, 400);

    const files = await fetch(base + "/__files.json");
    assert.equal(files.status, 200);
    const listing = await files.json();
    assert.ok(listing.indexOf("code/data/data.sqlite") !== -1);

    const get_sql = await fetch(base + "/__sql");
    assert.equal(get_sql.status, 405);

    const home = await fetch(base + "/");
    assert.equal(home.status, 200);
    const home_html = await home.text();
    assert.match(home_html, /Quick battles/);
    assert.equal(home_html.indexOf("/ts_build/code/twe.js"), -1);

    const play = await fetch(base + "/play.html");
    assert.equal(play.status, 200);
    const play_html = await play.text();
    assert.match(play_html, /\/ts_build\/code\/twe\.js/);

    const objects = await fetch(base + "/__objects.json");
    assert.equal(objects.status, 200);
    const object_names = await objects.json();
    assert.ok(object_names.indexOf("german_stug_iii_ausf_g") !== -1);
    assert.ok(object_names.indexOf("soviet_zis_3_artillery") !== -1);
    assert.ok(object_names.indexOf("soviet_zis_3_antitank") !== -1);
    assert.equal(object_names.length, new Set(object_names).size);
    assert.deepEqual(object_names, object_names.slice().sort());
});
