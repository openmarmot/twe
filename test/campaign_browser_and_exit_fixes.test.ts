/**
 * Browser campaign saves have no process and no node:sqlite.
 * QUIT during a load must set quit and return, including when that
 * used to hang the loading pump.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { Graphics_2D_Pygame } from "../code/engine/graphics_2d_pygame.js";
import * as io from "../code/ts_compat/io.js";
import * as pygame from "../code/ts_compat/pygame_shim.js";

function memory_storage(): any {
    const store = new Map<string, string>();
    const order: string[] = [];
    return {
        getItem(key: string): string | null {
            return store.has(key) ? store.get(key) : null;
        },
        setItem(key: string, value: string): void {
            if (!store.has(key)) {
                order.push(key);
            }
            store.set(key, String(value));
        },
        key(index: number): string | null {
            return index >= 0 && index < order.length ? order[index] : null;
        },
        get length(): number {
            return order.length;
        },
    };
}

function with_browser(fn: (storage: any) => void): void {
    const saved = (globalThis as any).process;
    const storage = memory_storage();
    (globalThis as any).localStorage = storage;
    delete (globalThis as any).process;
    try {
        assert.equal(typeof process, "undefined");
        fn(storage);
    } finally {
        (globalThis as any).process = saved;
        delete (globalThis as any).localStorage;
    }
}

function campaign_create(conn: io.SqliteConn): void {
    const cursor = conn.cursor();
    const maps = ["map_A0", "map_L11"];
    for (let i = 0; i < maps.length; i++) {
        const create_table_sql = "\n                CREATE TABLE IF NOT EXISTS " + maps[i] + " (\n                    id INTEGER PRIMARY KEY AUTOINCREMENT,\n                    world_builder_identity TEXT,\n                    name TEXT NOT NULL,\n                    world_coords TEXT,\n                    rotation TEXT,\n                    inventory TEXT\n                );\n                ";
        cursor.execute(create_table_sql);
        conn.commit();
    }
    cursor.execute("\n        CREATE TABLE IF NOT EXISTS banks (\n            id INTEGER PRIMARY KEY AUTOINCREMENT,\n            name TEXT,\n            currencies_accepted TEXT,\n            commodities_accepted TEXT,\n            bank_internal_account TEXT,\n            account_increment TEXT,\n            exchange_markup TEXT,\n            factions_accepted TEXT\n        );\n        ");
    conn.commit();
    cursor.execute("\n        CREATE TABLE IF NOT EXISTS bank_accounts (\n            id INTEGER PRIMARY KEY AUTOINCREMENT,\n            bank_name TEXT,\n            account_number TEXT,\n            holdings TEXT\n        );\n        ");
    conn.commit();
    cursor.execute("\n        CREATE TABLE IF NOT EXISTS strategic_ai (\n            id INTEGER PRIMARY KEY AUTOINCREMENT,\n            faction TEXT,\n            treasury_bank_name TEXT,\n            treasury_account_number TEXT\n        );\n        ");
    conn.commit();
    conn.close();
}

test("browser campaign create, list, and load without process", () => {
    with_browser((storage) => {
        const file_name = "save_browser_" + Date.now() + ".sqlite";
        const written = "saves/" + file_name;
        let conn = io.sqlite_connect(written);
        campaign_create(conn);

        conn = io.sqlite_connect(written);
        const cursor = conn.cursor();
        cursor.execute("\n            DELETE FROM map_A0;\n            ");
        conn.commit();
        const insert_sql = "\n                INSERT INTO map_A0 (world_builder_identity, name, world_coords, rotation, inventory)\n                VALUES (?, ?, ?, ?, ?)\n                ";
        cursor.executemany(insert_sql, [
            ["german_rifle", "Hans", "10.0,20.0", "90.0", ""],
            ["soviet_rifle", "Ivan", "3,4", "0.0", "kar98k"],
        ]);
        conn.commit();
        cursor.execute("\n            INSERT INTO banks \n            (name, currencies_accepted, commodities_accepted, bank_internal_account, account_increment, exchange_markup, factions_accepted)\n            VALUES (?, ?, ?, ?, ?, ?, ?);\n            ", [
            "Reichsbank", "reichsmark", "fuel", "0", "1", "0.05", "german",
        ]);
        conn.commit();
        cursor.executemany("\n                INSERT INTO bank_accounts (bank_name, account_number, holdings)\n                VALUES (?, ?, ?)\n                ", [
            ["Reichsbank", "1", "reichsmark:50.0"],
            ["Reichsbank", "2", ""],
        ]);
        conn.commit();
        cursor.execute("\n            INSERT INTO strategic_ai \n            (faction, treasury_bank_name, treasury_account_number)\n            VALUES (?, ?, ?);\n            ", ["german", "Reichsbank", "1"]);
        conn.commit();
        // Uncommitted insert is rolled back on close, same as sqlite3.
        cursor.execute(insert_sql, ["dropped", "Nope", "0,0", "0", ""]);
        conn.close();

        const save_folder = "./saves";
        assert.equal(io.exists(save_folder), true);
        const listed = io.list_dir(save_folder);
        const names = [];
        for (let i = 0; i < listed.length; i++) {
            const f = listed[i];
            if (io.is_file(save_folder + "/" + f) && f.endsWith(".sqlite")) {
                names.push(f);
            }
        }
        assert.ok(names.indexOf(file_name) !== -1);

        let stored = false;
        for (let i = 0; i < storage.length; i++) {
            const key = storage.key(i);
            if (key && key.indexOf(file_name) !== -1) {
                stored = true;
            }
        }
        assert.equal(stored, true);

        // The menu opens "saves/<file>" after listing "./saves".
        conn = io.sqlite_connect("saves/" + file_name);
        const again = conn.cursor();
        again.execute("\n        SELECT name FROM sqlite_master \n        WHERE type='table' \n        AND name LIKE 'map_%';\n        ");
        const tables = again.fetchall();
        const table_names = [];
        for (let i = 0; i < tables.length; i++) {
            table_names.push(tables[i][0]);
        }
        assert.ok(table_names.indexOf("map_A0") !== -1);
        assert.ok(table_names.indexOf("map_L11") !== -1);
        assert.equal(table_names.indexOf("banks"), -1);

        again.execute("SELECT * FROM map_A0;");
        const rows = again.fetchall();
        assert.equal(rows.length, 2);
        assert.equal(rows[0][1], "german_rifle");
        assert.equal(rows[0][2], "Hans");
        assert.equal(rows[0][3], "10.0,20.0");
        assert.equal(rows[1][1], "soviet_rifle");
        assert.equal(rows[1][5], "kar98k");
        assert.equal(rows[0][0] === "dropped" || rows[1][2] === "Nope", false);

        again.execute("SELECT * FROM banks;");
        const banks = again.fetchall();
        assert.equal(banks.length, 1);
        assert.equal(banks[0][1], "Reichsbank");
        assert.equal(banks[0][6], "0.05");

        again.execute("SELECT * FROM bank_accounts;");
        const accounts = again.fetchall();
        assert.equal(accounts.length, 2);
        assert.equal(accounts[0][1], "Reichsbank");
        assert.equal(accounts[0][2], "1");
        assert.equal(accounts[1][3], "");

        again.execute("SELECT * FROM strategic_ai;");
        const ais = again.fetchall();
        assert.equal(ais.length, 1);
        assert.equal(ais[0][1], "german");
        assert.equal(ais[0][3], "1");
        conn.close();

        // A second connect through the ./saves path reads the same save.
        conn = io.sqlite_connect("./saves/" + file_name);
        conn.cursor().execute("SELECT * FROM map_L11;");
        assert.equal(conn.cursor().execute("SELECT * FROM map_L11;").fetchall().length, 0);
        conn.close();
    });
});

test("node campaign sqlite still round-trips", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "twe-campaign-"));
    const file_path = path.join(dir, "save_node.sqlite");
    try {
        let conn = io.sqlite_connect(file_path);
        campaign_create(conn);
        conn = io.sqlite_connect(file_path);
        const cursor = conn.cursor();
        cursor.execute(
            "INSERT INTO map_A0 (world_builder_identity, name, world_coords, rotation, inventory) VALUES (?, ?, ?, ?, ?)",
            ["german_rifle", "Hans", "10.0,20.0", "90.0", ""]
        );
        conn.commit();
        conn.close();
        conn = io.sqlite_connect(file_path);
        const rows = conn.cursor().execute("SELECT name FROM map_A0;").fetchall();
        assert.equal(rows.length, 1);
        assert.equal(rows[0][0], "Hans");
        const header = fs.readFileSync(file_path).subarray(0, 15).toString("utf8");
        assert.equal(header, "SQLite format 3");
        conn.close();
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

function loading_engine(): any {
    const engine: any = Object.create(Graphics_2D_Pygame.prototype);
    engine.quit = false;
    engine.mode = 0;
    engine.game_menu = { text_queue: [] };
    engine.key_down_translations = new Map([
        [pygame.K_1, "1"],
        [pygame.K_2, "2"],
    ]);
    engine.render_mode_0 = () => {
        engine.drew_menu = (engine.drew_menu || 0) + 1;
    };
    engine.switch_mode = () => {
        engine.switched = true;
        engine.mode = 1;
    };
    engine.menu_keys = [];
    engine.game_menu.handle_input = (key: string) => {
        engine.menu_keys.push(key);
    };
    return engine;
}

function post_quit(): void {
    pygame.event.post(new pygame.event.Event(pygame.QUIT));
}

function frames_until_stopped(engine: any, limit: number): number {
    let running = true;
    let frames = 0;
    while (running && frames < limit) {
        if (engine.quit === false) {
            engine.handle_input();
            if (engine.mode === 0) {
                engine.render_mode_0();
            }
        }
        if (engine.quit) {
            running = false;
        }
        frames += 1;
    }
    return frames;
}

test("QUIT during campaign load is not dropped and does not hang", () => {
    for (let i = 0; i < 24; i++) {
        pygame.event._reset();
        const engine = loading_engine();
        const started = Date.now();
        if (i % 3 === 0) {
            post_quit();
            engine.load_battle_from_thread("civilian", () => {
                engine.worker_ran = true;
            }, [], "Creating quick battle map objects...");
            assert.equal(engine.worker_ran, undefined);
        } else if (i % 3 === 1) {
            engine.load_world = () => {
                engine.chained = true;
            };
            engine.load_battle_from_thread("civilian", (result: any) => {
                post_quit();
                result[0] = {
                    map_objects: [{ name: "squad" }],
                    name: "Battle",
                    defending_faction: "none",
                };
            }, [], "Loading world ...");
            assert.equal(engine.chained, undefined);
            assert.equal(engine.drew_menu >= 1, true);
        } else {
            post_quit();
            engine.load_world("civilian", "A0", [], "none");
            assert.equal(engine.switched, undefined);
            assert.equal(engine.mode, 0);
        }
        const elapsed = Date.now() - started;
        assert.ok(elapsed < 1000, "load hung on run " + i + " (" + elapsed + "ms)");
        assert.equal(engine.quit, true, "QUIT dropped on run " + i);
        assert.equal(engine.mode, 0, "left in a mode transition on run " + i);
        const frames = frames_until_stopped(engine, 8);
        assert.ok(frames < 8, "main loop kept drawing mode 0 on run " + i);
        pygame.event._reset();
    }
});

test("a loading thread that never dies does not spin or block", () => {
    pygame.event._reset();
    const engine = loading_engine();
    const started = Date.now();
    engine._finish_loading_thread({
        is_alive(): boolean {
            return true;
        },
    });
    assert.ok(Date.now() - started < 200);
    assert.equal(engine.quit, false);

    post_quit();
    const again = Date.now();
    engine._finish_loading_thread({
        is_alive(): boolean {
            return true;
        },
    });
    assert.ok(Date.now() - again < 200);
    assert.equal(engine.quit, true);
    assert.ok(frames_until_stopped(engine, 8) < 8);
    pygame.event._reset();
});

test("QUIT in the same batch as a campaign key is handled first", () => {
    pygame.event._reset();
    const engine = loading_engine();
    pygame.event.post(new pygame.event.Event(pygame.KEYDOWN, { key: pygame.K_2 }));
    pygame.event.post(new pygame.event.Event(pygame.KEYDOWN, { key: pygame.K_1 }));
    post_quit();
    engine.handle_input();
    assert.equal(engine.quit, true);
    assert.deepEqual(engine.menu_keys, []);
    assert.ok(frames_until_stopped(engine, 8) < 8);

    pygame.event._reset();
    const menu = loading_engine();
    pygame.event.post(new pygame.event.Event(pygame.KEYDOWN, { key: pygame.K_1 }));
    menu.handle_input();
    assert.equal(menu.quit, false);
    assert.deepEqual(menu.menu_keys, ["1"]);
    pygame.event._reset();
});
