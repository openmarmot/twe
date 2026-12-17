/**
 * Filesystem stand-in for the Python port.
 *
 * Not a translation of a .py file. The game logic keeps Python's paths and
 * file formats. This module is the only place that touches storage, so a
 * browser backend can replace the Node functions later (localStorage or
 * similar) without editing strategic_map.ts.
 *
 * Node backend (tests and the desktop shell):
 *   read_text(path) -> string          Python open(path, encoding="utf-8").read()
 *   write_text(path, text) -> void     Python open(path, "w", encoding="utf-8").write(text)
 *   read_bytes(path) -> Uint8Array     Python open(path, "rb").read()
 *   write_bytes(path, data) -> void    Python open(path, "wb").write(data)
 *   list_dir(path) -> string[]         Python os.listdir (names, not paths; not sorted)
 *   exists(path) -> boolean
 *   sqlite_connect(path) -> connection Python sqlite3.connect
 *
 * sqlite_connect speaks the SQL strategic_map.ts runs. The Node backend uses
 * node:sqlite and write_bytes stores a SQLite database file. The browser has
 * no node:sqlite and no process global. It runs that same statement subset
 * in memory (CREATE TABLE, INSERT, SELECT, DELETE, sqlite_master, the
 * transaction calls this module already issues) and write_bytes stores the
 * tables in localStorage. The menu lists those saves. strategic_map.ts is
 * unchanged.
 *
 * The SQLite library writes its pages to a scratch file while the connection
 * is open. close() copies that file through write_bytes. Commit durability
 * for the logical path is on close(), which is when this game reconnects.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { DatabaseSync } from "node:sqlite";

// Checked on each call. The game page has no process global; a test deletes
// it to simulate that. A module-level const would stay true after the delete.
function is_node(): boolean {
    return typeof process !== "undefined" && process.versions != null && process.versions.node != null;
}

// Browser saves live in localStorage when the page has it, and in this map
// either way. Keys are the game's paths ("saves/foo.sqlite"). "./saves" and
// "saves" are the same directory: the menu lists one and the campaign writes
// the other. Node never reads this map. Fetch is not used: these calls are
// synchronous, same as Python's open() and os.listdir.
const browser_files = new Map<string, Uint8Array>();
const BROWSER_PREFIX = "twe-file:";

function browser_norm(file_path: string): string {
    let text = String(file_path).replace(/\\/g, "/");
    while (text.startsWith("./")) {
        text = text.slice(2);
    }
    text = text.replace(/\/{2,}/g, "/");
    return text;
}

function browser_storage(): any {
    const storage = (globalThis as any).localStorage;
    if (storage && typeof storage.getItem === "function") {
        return storage;
    }
    return null;
}

function browser_load(file_path: string): Uint8Array | null {
    const key = browser_norm(file_path);
    const memory = browser_files.get(key);
    if (memory) {
        return memory;
    }
    const storage = browser_storage();
    if (!storage) {
        return null;
    }
    const text = storage.getItem(BROWSER_PREFIX + key);
    if (text == null) {
        return null;
    }
    const binary = atob(text);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    browser_files.set(key, bytes);
    return bytes;
}

function browser_save(file_path: string, data: Uint8Array): void {
    const key = browser_norm(file_path);
    const copy = new Uint8Array(data);
    browser_files.set(key, copy);
    const storage = browser_storage();
    if (!storage) {
        return;
    }
    let binary = "";
    for (let i = 0; i < copy.length; i++) {
        binary += String.fromCharCode(copy[i]);
    }
    try {
        storage.setItem(BROWSER_PREFIX + key, btoa(binary));
    } catch (_err) {
        // Quota or a private-mode store. The session map still has the save,
        // so Load Campaign works until the page is closed.
    }
}

function browser_child_names(dir_path: string): string[] {
    const prefix = browser_norm(dir_path).replace(/\/$/, "") + "/";
    const names: string[] = [];
    const seen: any = {};
    const consider = (full: string) => {
        if (full.indexOf(prefix) !== 0) {
            return;
        }
        const name = full.slice(prefix.length).split("/")[0];
        if (name && !seen[name]) {
            seen[name] = true;
            names.push(name);
        }
    };
    for (const key of browser_files.keys()) {
        consider(key);
    }
    const storage = browser_storage();
    if (storage) {
        for (let i = 0; i < storage.length; i++) {
            const stored = storage.key(i);
            if (stored && stored.indexOf(BROWSER_PREFIX) === 0) {
                consider(stored.slice(BROWSER_PREFIX.length));
            }
        }
    }
    return names;
}

export class SqliteError extends Error {
    kind: string;

    constructor(message: string) {
        super(message);
        this.kind = "sqlite3.Error";
        this.name = "sqlite3.Error";
    }
}

export function read_text(file_path: string): string {
    if (!is_node()) {
        const bytes = browser_load(file_path);
        if (!bytes) {
            throw new Error("ENOENT: " + file_path);
        }
        return new TextDecoder().decode(bytes);
    }
    return fs.readFileSync(file_path, "utf8");
}

export function write_text(file_path: string, text: string): void {
    if (!is_node()) {
        browser_save(file_path, new TextEncoder().encode(text));
        return;
    }
    fs.writeFileSync(file_path, text, "utf8");
}

export function read_bytes(file_path: string): Uint8Array {
    if (!is_node()) {
        const bytes = browser_load(file_path);
        if (!bytes) {
            throw new Error("ENOENT: " + file_path);
        }
        return bytes;
    }
    return fs.readFileSync(file_path);
}

export function write_bytes(file_path: string, data: Uint8Array): void {
    if (!is_node()) {
        browser_save(file_path, data);
        return;
    }
    fs.writeFileSync(file_path, data);
}

export function list_dir(dir_path: string): string[] {
    if (!is_node()) {
        return browser_child_names(dir_path);
    }
    // readdirSync sorts on this Node. os.listdir does not, so walk with opendir.
    const names: string[] = [];
    const dir = fs.opendirSync(dir_path);
    let entry = dir.readSync();
    while (entry !== null) {
        names.push(entry.name);
        entry = dir.readSync();
    }
    dir.closeSync();
    return names;
}

export function exists(file_path: string): boolean {
    if (!is_node()) {
        if (browser_load(file_path)) {
            return true;
        }
        return browser_child_names(file_path).length > 0;
    }
    return fs.existsSync(file_path);
}

export function is_file(file_path: string): boolean {
    if (!is_node()) {
        return browser_load(file_path) != null;
    }
    try {
        return fs.statSync(file_path).isFile();
    } catch (_err) {
        return false;
    }
}

let scratch_serial = 0;

function is_dml(sql: string): boolean {
    const word = sql.trim().split(/\s+/, 1)[0].toUpperCase();
    return word === "INSERT" || word === "UPDATE" || word === "DELETE" || word === "REPLACE";
}

function wrap_sqlite(err: any): SqliteError {
    if (err instanceof SqliteError) {
        return err;
    }
    const message = err && err.message ? String(err.message) : String(err);
    return new SqliteError(message);
}

// Campaign saves only. Not a SQLite file parser. Node keeps using node:sqlite
// so an existing saves/*.sqlite file still opens there.
interface BrowserColumn {
    name: string;
    not_null: boolean;
    pk: boolean;
    auto: boolean;
}

interface BrowserTable {
    name: string;
    columns: BrowserColumn[];
    rows: any[][];
    next_id: number;
}

function collapse_sql(sql: string): string {
    let out = "";
    let quote: string | null = null;
    for (let i = 0; i < sql.length; i++) {
        const c = sql[i];
        if (quote) {
            out += c;
            if (c === quote) {
                if (sql[i + 1] === quote) {
                    out += sql[i + 1];
                    i += 1;
                } else {
                    quote = null;
                }
            }
            continue;
        }
        if (c === "'" || c === "\"") {
            quote = c;
            out += c;
            continue;
        }
        if (c === " " || c === "\n" || c === "\r" || c === "\t") {
            if (out.length === 0 || out[out.length - 1] !== " ") {
                out += " ";
            }
            continue;
        }
        out += c;
    }
    let text = out.trim();
    while (text.endsWith(";")) {
        text = text.slice(0, -1).trim();
    }
    return text;
}

function ident_ok(name: string): boolean {
    return /^[A-Za-z_][A-Za-z0-9_]*$/.test(name);
}

function sql_like(pattern: string, value: string): boolean {
    let re = "^";
    for (let i = 0; i < pattern.length; i++) {
        const c = pattern[i];
        if (c === "%") {
            re += ".*";
        } else if (c === "_") {
            re += ".";
        } else {
            re += c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        }
    }
    re += "$";
    return new RegExp(re, "i").test(value);
}

function split_and(where: string): string[] {
    const parts: string[] = [];
    let cur = "";
    let quote: string | null = null;
    for (let i = 0; i < where.length; i++) {
        const c = where[i];
        if (quote) {
            cur += c;
            if (c === quote) {
                quote = null;
            }
            continue;
        }
        if (c === "'") {
            quote = "'";
            cur += c;
            continue;
        }
        if (where.slice(i, i + 5).toUpperCase() === " AND ") {
            parts.push(cur.trim());
            cur = "";
            i += 4;
            continue;
        }
        cur += c;
    }
    if (cur.trim()) {
        parts.push(cur.trim());
    }
    return parts;
}

class BrowserStatement {
    db: BrowserDb;
    sql: string;
    _done: { columns: { name: string }[]; rows: any[] } | null;

    constructor(db: BrowserDb, sql: string) {
        this.db = db;
        this.sql = sql;
        this._done = null;
    }

    columns(): { name: string }[] {
        if (!this._done) {
            this._done = this.db.run_statement(this.sql, []);
        }
        return this._done.columns;
    }

    all(...params: any[]): any[] {
        if (!this._done) {
            this._done = this.db.run_statement(this.sql, params);
        }
        return this._done.rows;
    }

    run(...params: any[]): void {
        this._done = this.db.run_statement(this.sql, params);
    }
}

class BrowserDb {
    tables: Map<string, BrowserTable>;
    snapshot: Map<string, BrowserTable> | null;

    constructor() {
        this.tables = new Map();
        this.snapshot = null;
    }

    static from_bytes(bytes: Uint8Array): BrowserDb {
        const text = new TextDecoder().decode(bytes);
        if (text.startsWith("SQLite format 3")) {
            throw new SqliteError("browser campaign store cannot read a native sqlite file");
        }
        let payload: any = null;
        try {
            payload = JSON.parse(text);
        } catch (_err) {
            payload = null;
        }
        if (!payload || payload.twe_campaign_db !== 1 || !Array.isArray(payload.tables)) {
            throw new SqliteError("campaign database is not readable");
        }
        const db = new BrowserDb();
        for (let i = 0; i < payload.tables.length; i++) {
            const src = payload.tables[i];
            if (!src || typeof src.name !== "string" || !Array.isArray(src.columns) || !Array.isArray(src.rows)) {
                throw new SqliteError("campaign database is not readable");
            }
            const columns: BrowserColumn[] = [];
            for (let c = 0; c < src.columns.length; c++) {
                const col = src.columns[c];
                columns.push({
                    name: String(col.name),
                    not_null: !!col.not_null,
                    pk: !!col.pk,
                    auto: !!col.auto,
                });
            }
            const rows: any[][] = [];
            for (let r = 0; r < src.rows.length; r++) {
                rows.push((src.rows[r] || []).slice());
            }
            const table: BrowserTable = {
                name: src.name,
                columns: columns,
                rows: rows,
                next_id: typeof src.next_id === "number" ? src.next_id : 1,
            };
            db.tables.set(src.name, table);
        }
        return db;
    }

    export_bytes(): Uint8Array {
        const tables = [];
        for (const table of this.tables.values()) {
            tables.push({
                name: table.name,
                columns: table.columns,
                rows: table.rows,
                next_id: table.next_id,
            });
        }
        const text = JSON.stringify({ twe_campaign_db: 1, tables: tables });
        return new TextEncoder().encode(text);
    }

    close(): void {
    }

    exec(sql: string): void {
        this.run_statement(sql, []);
    }

    prepare(sql: string): BrowserStatement {
        return new BrowserStatement(this, sql);
    }

    run_statement(sql: string, params: any[]): { columns: { name: string }[]; rows: any[] } {
        const text = collapse_sql(sql);
        const word = (text.split(" ", 1)[0] || "").toUpperCase();
        if (word === "BEGIN") {
            if (this.snapshot) {
                throw new Error("cannot start a transaction within a transaction");
            }
            this.snapshot = clone_tables(this.tables);
            return { columns: [], rows: [] };
        }
        if (word === "COMMIT" || word === "END") {
            this.snapshot = null;
            return { columns: [], rows: [] };
        }
        if (word === "ROLLBACK") {
            if (this.snapshot) {
                this.tables = this.snapshot;
            }
            this.snapshot = null;
            return { columns: [], rows: [] };
        }
        if (word === "CREATE") {
            this.create_table(text);
            return { columns: [], rows: [] };
        }
        if (word === "INSERT" || word === "REPLACE") {
            this.insert_row(text, params);
            return { columns: [], rows: [] };
        }
        if (word === "DELETE") {
            this.delete_rows(text);
            return { columns: [], rows: [] };
        }
        if (word === "SELECT") {
            return this.select_rows(text);
        }
        throw new Error("browser campaign db cannot run: " + text.slice(0, 160));
    }

    create_table(sql: string): void {
        const match = sql.match(/^CREATE TABLE (IF NOT EXISTS )?([A-Za-z_][A-Za-z0-9_]*) \((.*)\)$/i);
        if (!match) {
            throw new Error("unsupported CREATE: " + sql.slice(0, 160));
        }
        const name = match[2];
        if (this.table(name)) {
            if (match[1]) {
                return;
            }
            throw new Error("table " + name + " already exists");
        }
        const columns: BrowserColumn[] = [];
        const defs = match[3].split(",");
        for (let i = 0; i < defs.length; i++) {
            const def = defs[i].trim();
            if (!def) {
                continue;
            }
            const parts = def.split(/\s+/);
            const col_name = parts[0];
            if (!ident_ok(col_name)) {
                throw new Error("bad column name: " + col_name);
            }
            const upper = def.toUpperCase();
            columns.push({
                name: col_name,
                not_null: upper.indexOf("NOT NULL") !== -1,
                pk: upper.indexOf("PRIMARY KEY") !== -1,
                auto: upper.indexOf("AUTOINCREMENT") !== -1,
            });
        }
        this.tables.set(name, {
            name: name,
            columns: columns,
            rows: [],
            next_id: 1,
        });
    }

    insert_row(sql: string, params: any[]): void {
        const match = sql.match(/^INSERT INTO ([A-Za-z_][A-Za-z0-9_]*) \(([^)]+)\) VALUES \((.+)\)$/i);
        if (!match) {
            throw new Error("unsupported INSERT: " + sql.slice(0, 160));
        }
        const table = this.require_table(match[1]);
        const col_names = match[2].split(",");
        const placeholders = match[3].split(",");
        if (col_names.length !== placeholders.length) {
            throw new Error("INSERT column count does not match values");
        }
        if (params.length < col_names.length) {
            throw new Error("INSERT missing parameters");
        }
        const row = [];
        for (let i = 0; i < table.columns.length; i++) {
            row.push(null);
        }
        const seen: any = {};
        for (let i = 0; i < col_names.length; i++) {
            const col_name = col_names[i].trim();
            if (placeholders[i].trim() !== "?") {
                throw new Error("INSERT values must be placeholders");
            }
            const index = column_index(table, col_name);
            if (index < 0) {
                throw new Error("no such column: " + col_name);
            }
            seen[index] = true;
            row[index] = params[i];
        }
        for (let i = 0; i < table.columns.length; i++) {
            const col = table.columns[i];
            if (seen[i]) {
                continue;
            }
            if (col.pk && col.auto) {
                row[i] = table.next_id;
                table.next_id += 1;
                continue;
            }
            if (col.not_null) {
                throw new Error("NOT NULL constraint failed: " + table.name + "." + col.name);
            }
        }
        const pk = pk_index(table);
        if (pk >= 0 && row[pk] != null) {
            const id_num = Number(row[pk]);
            if (Number.isFinite(id_num) && id_num >= table.next_id) {
                table.next_id = id_num + 1;
            }
            for (let r = 0; r < table.rows.length; r++) {
                if (table.rows[r][pk] === row[pk]) {
                    throw new Error("UNIQUE constraint failed: " + table.name);
                }
            }
        }
        table.rows.push(row);
    }

    delete_rows(sql: string): void {
        const match = sql.match(/^DELETE FROM ([A-Za-z_][A-Za-z0-9_]*)$/i);
        if (!match) {
            throw new Error("unsupported DELETE: " + sql.slice(0, 160));
        }
        const table = this.require_table(match[1]);
        table.rows = [];
    }

    select_rows(sql: string): { columns: { name: string }[]; rows: any[] } {
        const master = sql.match(/^SELECT (.+) FROM sqlite_master(?: WHERE (.+))?$/i);
        if (master) {
            return this.select_master(master[1], master[2] || "");
        }
        const star = sql.match(/^SELECT \* FROM ([A-Za-z_][A-Za-z0-9_]*)$/i);
        if (!star) {
            throw new Error("unsupported SELECT: " + sql.slice(0, 160));
        }
        const table = this.require_table(star[1]);
        const columns = [];
        for (let i = 0; i < table.columns.length; i++) {
            columns.push({ name: table.columns[i].name });
        }
        const rows = [];
        for (let r = 0; r < table.rows.length; r++) {
            const obj: any = {};
            for (let c = 0; c < columns.length; c++) {
                obj[columns[c].name] = table.rows[r][c];
            }
            rows.push(obj);
        }
        return { columns: columns, rows: rows };
    }

    select_master(what: string, where: string): { columns: { name: string }[]; rows: any[] } {
        const wanted = what.trim();
        if (wanted !== "*" && wanted.toLowerCase() !== "name") {
            throw new Error("unsupported sqlite_master select: " + wanted);
        }
        const columns = wanted === "*"
            ? [{ name: "type" }, { name: "name" }, { name: "tbl_name" }]
            : [{ name: "name" }];
        const rows = [];
        for (const table of this.tables.values()) {
            const record: any = {
                type: "table",
                name: table.name,
                tbl_name: table.name,
            };
            if (where && !master_where(record, where)) {
                continue;
            }
            if (wanted === "*") {
                rows.push({ type: record.type, name: record.name, tbl_name: record.tbl_name });
            } else {
                rows.push({ name: record.name });
            }
        }
        return { columns: columns, rows: rows };
    }

    table(name: string): BrowserTable | null {
        const direct = this.tables.get(name);
        if (direct) {
            return direct;
        }
        const lower = name.toLowerCase();
        for (const table of this.tables.values()) {
            if (table.name.toLowerCase() === lower) {
                return table;
            }
        }
        return null;
    }

    require_table(name: string): BrowserTable {
        const table = this.table(name);
        if (!table) {
            throw new Error("no such table: " + name);
        }
        return table;
    }
}

function clone_tables(tables: Map<string, BrowserTable>): Map<string, BrowserTable> {
    const out = new Map<string, BrowserTable>();
    for (const table of tables.values()) {
        const rows = [];
        for (let i = 0; i < table.rows.length; i++) {
            rows.push(table.rows[i].slice());
        }
        const columns = [];
        for (let i = 0; i < table.columns.length; i++) {
            const col = table.columns[i];
            columns.push({
                name: col.name,
                not_null: col.not_null,
                pk: col.pk,
                auto: col.auto,
            });
        }
        out.set(table.name, {
            name: table.name,
            columns: columns,
            rows: rows,
            next_id: table.next_id,
        });
    }
    return out;
}

function column_index(table: BrowserTable, name: string): number {
    const lower = name.toLowerCase();
    for (let i = 0; i < table.columns.length; i++) {
        if (table.columns[i].name.toLowerCase() === lower) {
            return i;
        }
    }
    return -1;
}

function pk_index(table: BrowserTable): number {
    for (let i = 0; i < table.columns.length; i++) {
        if (table.columns[i].pk) {
            return i;
        }
    }
    return -1;
}

function unquote_sql(text: string): string | null {
    const match = text.match(/^'([^']*)'$/);
    if (!match) {
        return null;
    }
    return match[1];
}

function master_where(record: any, where: string): boolean {
    const parts = split_and(where);
    for (let i = 0; i < parts.length; i++) {
        const eq = parts[i].match(/^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*('(?:[^']*)')$/);
        if (eq) {
            const value = unquote_sql(eq[2]);
            if (record[eq[1].toLowerCase()] !== value && record[eq[1]] !== value) {
                return false;
            }
            continue;
        }
        const like = parts[i].match(/^([A-Za-z_][A-Za-z0-9_]*)\s+LIKE\s+('(?:[^']*)')$/i);
        if (like) {
            const value = unquote_sql(like[2]);
            const field = record[like[1].toLowerCase()];
            if (!sql_like(value || "", field == null ? "" : String(field))) {
                return false;
            }
            continue;
        }
        throw new Error("unsupported sqlite_master predicate: " + parts[i]);
    }
    return true;
}

export class SqliteCursor {
    conn: SqliteConn;
    description: any[] | null;
    _rows: any[][];

    constructor(conn: SqliteConn) {
        this.conn = conn;
        this.description = null;
        this._rows = [];
    }

    execute(sql: string, params?: any[]): SqliteCursor {
        try {
            this._execute(sql, params);
        } catch (err) {
            throw wrap_sqlite(err);
        }
        return this;
    }

    executemany(sql: string, rows: any[][]): void {
        try {
            this.conn._ensure_transaction();
            this.conn._dirty = true;
            const stmt = this.conn._db.prepare(sql);
            for (let i = 0; i < rows.length; i++) {
                stmt.run(...rows[i]);
            }
            this.description = null;
            this._rows = [];
        } catch (err) {
            throw wrap_sqlite(err);
        }
    }

    fetchall(): any[][] {
        return this._rows;
    }

    _execute(sql: string, params?: any[]): void {
        const querying = sql.trim().toUpperCase().startsWith("SELECT");
        if (!querying && is_dml(sql)) {
            this.conn._ensure_transaction();
            this.conn._dirty = true;
        } else if (!querying) {
            // DDL. Python's legacy sqlite3 commits an open transaction
            // before a DDL statement, then runs the DDL on its own.
            this.conn._commit_open();
            this.conn._dirty = true;
        }
        if (params && params.length) {
            const stmt = this.conn._db.prepare(sql);
            if (querying) {
                this._capture(stmt, stmt.all(...params));
            } else {
                stmt.run(...params);
                this.description = null;
                this._rows = [];
            }
            return;
        }
        if (querying) {
            const stmt = this.conn._db.prepare(sql);
            this._capture(stmt, stmt.all());
            return;
        }
        this.conn._db.exec(sql);
        this.description = null;
        this._rows = [];
    }

    _capture(stmt: any, rows: any[]): void {
        const cols = stmt.columns();
        const description = [];
        for (let i = 0; i < cols.length; i++) {
            description.push([cols[i].name]);
        }
        this.description = description;
        const out = [];
        for (let r = 0; r < rows.length; r++) {
            const row = rows[r];
            const values = [];
            for (let c = 0; c < cols.length; c++) {
                values.push(row[cols[c].name]);
            }
            out.push(values);
        }
        this._rows = out;
    }
}

export class SqliteConn {
    _db: any;
    _path: string;
    _scratch: string;
    _in_transaction: boolean;
    _closed: boolean;
    _dirty: boolean;
    _existed: boolean;

    constructor(file_path: string) {
        this._path = file_path;
        this._in_transaction = false;
        this._closed = false;
        this._dirty = false;
        this._existed = exists(file_path);
        if (!is_node()) {
            // No process, no scratch file, no node:sqlite. Pages and tests
            // that hide process land here.
            this._scratch = "";
            if (this._existed) {
                this._db = BrowserDb.from_bytes(read_bytes(file_path));
            } else {
                this._db = new BrowserDb();
            }
            return;
        }
        scratch_serial += 1;
        this._scratch = path.join(os.tmpdir(), "twe-sqlite-" + process.pid + "-" + scratch_serial + ".sqlite");
        if (this._existed) {
            fs.writeFileSync(this._scratch, read_bytes(file_path));
        }
        this._db = new DatabaseSync(this._scratch);
    }

    cursor(): SqliteCursor {
        return new SqliteCursor(this);
    }

    _ensure_transaction(): void {
        if (!this._in_transaction) {
            this._db.exec("BEGIN");
            this._in_transaction = true;
        }
    }

    _commit_open(): void {
        if (!this._in_transaction) {
            return;
        }
        this._db.exec("COMMIT");
        this._in_transaction = false;
    }

    commit(): void {
        // Python's commit() is a no-op when no transaction is open.
        try {
            this._commit_open();
        } catch (err) {
            throw wrap_sqlite(err);
        }
    }

    rollback(): void {
        if (!this._in_transaction) {
            return;
        }
        try {
            this._db.exec("ROLLBACK");
            this._in_transaction = false;
        } catch (err) {
            throw wrap_sqlite(err);
        }
    }

    close(): void {
        if (this._closed) {
            return;
        }
        // Python rolls an uncommitted transaction back on close.
        if (this._in_transaction) {
            try {
                this._db.exec("ROLLBACK");
            } catch (err) {
                // still close the handle
            }
            this._in_transaction = false;
        }
        if (!is_node()) {
            const bytes = this._db.export_bytes();
            this._db.close();
            this._closed = true;
            // A read-only connection must not rewrite the file. Python's sqlite3
            // leaves a database it only queried byte-for-byte unchanged.
            if (this._dirty || !this._existed) {
                write_bytes(this._path, bytes);
            }
            return;
        }
        this._db.close();
        this._closed = true;
        // A read-only connection must not rewrite the file. Python's sqlite3
        // leaves a database it only queried byte-for-byte unchanged.
        if (this._dirty || !this._existed) {
            const bytes = fs.readFileSync(this._scratch);
            write_bytes(this._path, bytes);
        }
        fs.unlinkSync(this._scratch);
        for (const suffix of ["-journal", "-wal", "-shm"]) {
            const extra = this._scratch + suffix;
            if (fs.existsSync(extra)) {
                fs.unlinkSync(extra);
            }
        }
    }
}

export function sqlite_connect(file_path: string): SqliteConn {
    return new SqliteConn(file_path);
}
