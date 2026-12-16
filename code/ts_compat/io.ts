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
 * sqlite_connect speaks the same SQL as Python's sqlite3 module. The Node
 * backend uses node:sqlite. The bytes returned to write_bytes are a SQLite
 * database file. A browser backend does not need node:sqlite: it can store
 * those same bytes, or reimplement the connection methods and keep the SQL
 * in strategic_map.ts unchanged.
 *
 * The SQLite library writes its pages to a scratch file while the connection
 * is open. close() copies that file through write_bytes. Commit durability
 * for the logical path is on close(), which is when this game reconnects.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { DatabaseSync } from "node:sqlite";

export class SqliteError extends Error {
    kind: string;

    constructor(message: string) {
        super(message);
        this.kind = "sqlite3.Error";
        this.name = "sqlite3.Error";
    }
}

export function read_text(file_path: string): string {
    return fs.readFileSync(file_path, "utf8");
}

export function write_text(file_path: string, text: string): void {
    fs.writeFileSync(file_path, text, "utf8");
}

export function read_bytes(file_path: string): Uint8Array {
    return fs.readFileSync(file_path);
}

export function write_bytes(file_path: string, data: Uint8Array): void {
    fs.writeFileSync(file_path, data);
}

export function list_dir(dir_path: string): string[] {
    return fs.readdirSync(dir_path);
}

export function exists(file_path: string): boolean {
    return fs.existsSync(file_path);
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
