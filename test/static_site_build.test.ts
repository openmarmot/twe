/**
 * The browser build is a static site/. Manifests, relative URLs, and the
 * in-memory tools_db path have to work without a dynamic backend.
 */

import assert from "node:assert/strict";
import { spawn, spawnSync, ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { after, test } from "node:test";

import { query_static_tables } from "../code/ts_compat/tools_db.js";

const root = path.resolve(".");
let server: ChildProcess | null = null;

after(() => {
    if (server) {
        server.kill();
        server = null;
    }
});

function read_text(rel: string): string {
    return fs.readFileSync(path.join(root, rel), "utf8");
}

test("build_site writes a self-contained static site", () => {
    const built = spawnSync(process.execPath, ["web/build_site.mjs"], {
        cwd: root,
        encoding: "utf8",
    });
    assert.equal(built.status, 0, built.stderr || built.stdout);

    const required = [
        "site/index.html",
        "site/play.html",
        "site/__assets.json",
        "site/__files.json",
        "site/__objects.json",
        "site/ts_build/code/twe.js",
    ];
    for (const rel of required) {
        const full = path.join(root, rel);
        assert.equal(fs.existsSync(full), true, rel);
        assert.ok(fs.statSync(full).size > 0, rel);
    }

    const assets = JSON.parse(read_text("site/__assets.json"));
    assert.ok(Array.isArray(assets));
    assert.ok(assets.length > 0);
    for (const rel of assets) {
        const full = path.join(root, "site", rel);
        assert.equal(fs.existsSync(full), true, rel);
        assert.ok(fs.statSync(full).size > 0, rel);
    }

    const files = JSON.parse(read_text("site/__files.json"));
    assert.equal(files.indexOf("code/data/data.sqlite"), -1);
    assert.equal(fs.existsSync(path.join(root, "site", "code", "data", "data.sqlite")), false);
    assert.ok(files.indexOf("code/data/game_data.ts") !== -1);
    assert.equal(fs.existsSync(path.join(root, "site", "code", "data", "game_data.ts")), true);
    assert.ok(files.some((name: string) => name.indexOf("object_defs/") !== -1 && name.endsWith(".ts")));

    const objects = JSON.parse(read_text("site/__objects.json"));
    assert.ok(objects.indexOf("german_stug_iii_ausf_g") !== -1);
    assert.deepEqual(objects, objects.slice().sort());
});

test("browser pages and shims use relative URLs and no /__sql", () => {
    const pages = [
        "web/index.html",
        "web/play.html",
        "web/shims/node_fs.js",
        "web/shims/node_url.js",
        "code/ts_compat/os_shim.ts",
        "code/ts_compat/pygame_shim.ts",
        "code/ts_compat/tool_page.ts",
        "code/ts_compat/tools_db.ts",
        "site/index.html",
        "site/play.html",
        "site/web/shims/node_fs.js",
    ];
    for (const rel of pages) {
        if (!fs.existsSync(path.join(root, rel))) {
            continue;
        }
        const text = read_text(rel);
        assert.equal(text.indexOf("/__sql"), -1, rel);
        assert.equal(text.indexOf("POST /__sql"), -1, rel);
        assert.equal(/fetch\(\s*["']\/__assets\.json["']/.test(text), false, rel);
        assert.equal(/fetch\(\s*["']\/__files\.json["']/.test(text), false, rel);
        assert.equal(/fetch\(\s*["']\/__objects\.json["']/.test(text), false, rel);
        assert.equal(/href=["']\/play\.html/.test(text), false, rel);
        assert.equal(/action=["']\/play\.html/.test(text), false, rel);
        assert.equal(/import\(\s*["']\/ts_build\//.test(text), false, rel);
        assert.equal(/["']\/web\/shims\//.test(text), false, rel);
    }

    const play = read_text("web/play.html");
    assert.match(play, /\.\/ts_build\/code\/twe\.js/);
    assert.match(play, /\.\/web\/shims\/node_fs\.js/);
    const index = read_text("web/index.html");
    assert.match(index, /\.\/__objects\.json/);
    assert.match(index, /\.\/play\.html/);
});

test("tools_db queries read game_data in memory", () => {
    const source = read_text("code/ts_compat/tools_db.ts");
    assert.equal(source.indexOf("XMLHttpRequest"), -1);
    assert.equal(source.indexOf("/__sql"), -1);
    assert.equal(/from\s+["']node:sqlite["']/.test(source), false);
    assert.equal(source.indexOf("DatabaseSync"), -1);
    assert.match(source, /game_data/);
    assert.match(source, /query_static_tables/);

    const pragma = query_static_tables("PRAGMA query_only = ON");
    assert.deepEqual(pragma.columns, []);

    const tables = query_static_tables("SELECT name FROM sqlite_master WHERE type='table'");
    const names = tables.rows.map((row) => row[0]);
    assert.ok(names.indexOf("squad_data") !== -1);
    assert.ok(names.indexOf("scenario_data") !== -1);
    assert.ok(names.indexOf("projectile_data") !== -1);

    const squad = query_static_tables("SELECT name FROM squad_data WHERE name=?", ["Civilian Small Group"]);
    assert.deepEqual(squad.columns, ["name"]);
    assert.deepEqual(squad.rows, [["Civilian Small Group"]]);

    const squads = query_static_tables("SELECT * FROM squad_data");
    assert.ok(squads.rows.length > 0);
    assert.ok(squads.columns.indexOf("members") !== -1);

    const rounds = query_static_tables("SELECT * FROM projectile_data");
    assert.ok(rounds.columns.indexOf("500") !== -1);
    assert.ok(rounds.rows.length > 0);

    const scenarios = query_static_tables("SELECT * FROM scenario_data ORDER BY sort_order, id");
    assert.ok(scenarios.rows.length > 0);
    assert.equal(scenarios.rows[0][scenarios.columns.indexOf("sort_order")], 1);

    const picked = query_static_tables(
        "SELECT name,projectile_material,case_material,grain_weight,velocity,contact_effect,shrapnel_count FROM projectile_data"
    );
    assert.deepEqual(picked.columns, [
        "name",
        "projectile_material",
        "case_material",
        "grain_weight",
        "velocity",
        "contact_effect",
        "shrapnel_count",
    ]);
    assert.ok(picked.rows.length > 10);

    assert.throws(() => query_static_tables("DELETE FROM squad_data"));
    assert.throws(() => query_static_tables("SELECT 1; DROP TABLE squad_data"));
});

test("rebuild.sh is executable and start.sh is gone", () => {
    assert.equal(fs.existsSync(path.join(root, "start.sh")), false);
    const rebuild = path.join(root, "rebuild.sh");
    assert.equal(fs.existsSync(rebuild), true);
    const mode = fs.statSync(rebuild).mode;
    assert.ok((mode & 0o111) !== 0, "rebuild.sh should be executable");
    assert.equal(fs.existsSync(path.join(root, "web", "sql_guard.mjs")), false);
});

test("serve.mjs hosts the static site manifests", async () => {
    if (!fs.existsSync(path.join(root, "site", "index.html"))) {
        const built = spawnSync(process.execPath, ["web/build_site.mjs"], {
            cwd: root,
            encoding: "utf8",
        });
        assert.equal(built.status, 0, built.stderr || built.stdout);
    }

    const port = 18766;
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

    const home = await fetch(base + "/");
    assert.equal(home.status, 200);
    const home_html = await home.text();
    assert.match(home_html, /Quick battles/);
    assert.match(home_html, /\.\/play\.html/);

    const play = await fetch(base + "/play.html");
    assert.equal(play.status, 200);
    const play_html = await play.text();
    assert.match(play_html, /\.\/ts_build\/code\/twe\.js/);

    const objects = await fetch(base + "/__objects.json");
    assert.equal(objects.status, 200);
    const object_names = await objects.json();
    assert.ok(object_names.indexOf("german_stug_iii_ausf_g") !== -1);

    const sql = await fetch(base + "/__sql", { method: "POST", body: "{}" });
    assert.equal(sql.status, 404);
});
