/**
 * SQLite for the developer tools.
 *
 * The game reads the static tables through game_data.ts. These tools open
 * the database file themselves (squad_data_tool, projectile_data_tool, and
 * query_check). Writes, when a caller makes them, cannot go through that
 * generated module.
 *
 * Node built-in `node:sqlite` (module sqlite 3.x linked into Node). Not an
 * npm package. On Node 22.24, which is what this environment runs, the
 * module loads without `--experimental-sqlite` and still prints
 * ExperimentalWarning. `StatementSync.columns()` is how cursor.description
 * is filled; that method is in Node 22.16 and later.
 *
 * The connection matches the slice of sqlite3 the tools call:
 *   connect, execute, cursor, row_factory = Row, description, fetchall, close
 * and the explicit transaction calls the tools do not use yet:
 *   query, commit
 * Python's default isolation is kept: INSERT/UPDATE/DELETE/REPLACE begin a
 * deferred transaction, commit() publishes it, and close() without commit
 * rolls it back. A second connection does not see the uncommitted rows.
 */

import { DatabaseSync } from "node:sqlite";

// Sentinel. connection.row_factory = Row makes fetchall() return rows that
// support record[column], same as sqlite3.Row. The default is tuples.
export const Row = { name: "sqlite3.Row" };

function normalize(value: any): any {
    if (typeof value === "bigint") {
        const as_number = Number(value);
        if (BigInt(as_number) === value) {
            return as_number;
        }
    }
    return value;
}

function sql_kind(sql: string): string {
    const stripped = sql.trim();
    if (/^begin\b/i.test(stripped)) {
        return "begin";
    }
    if (/^commit\b/i.test(stripped)) {
        return "commit";
    }
    if (/^rollback\b|^end\b/i.test(stripped)) {
        return "rollback";
    }
    if (/^(insert|update|delete|replace)\b/i.test(stripped)) {
        return "dml";
    }
    return "query";
}

// sqlite3.Row: record['0'] is the column named 0, record[0] is the first
// column. JavaScript object keys cannot tell those apart when a column is
// named "0". Name lookup wins, which is what SELECT * in the tools uses.
// Index lookup is used when that string is not a column name (sqlite_master
// does record[0] and the column is "name").
class SqliteRow {
    _columns: string[];
    _values: any[];

    constructor(columns: string[], values: any[]) {
        this._columns = columns;
        this._values = values;
        return new Proxy(this, {
            get(target, prop, receiver): any {
                if (prop === "_columns" || prop === "_values") {
                    return Reflect.get(target, prop, receiver);
                }
                if (typeof prop === "symbol") {
                    return Reflect.get(target, prop, receiver);
                }
                const key = String(prop);
                const named = target._columns.indexOf(key);
                if (named !== -1) {
                    return target._values[named];
                }
                if (/^(0|[1-9]\d*)$/.test(key)) {
                    const index = Number(key);
                    if (index >= 0 && index < target._values.length) {
                        return target._values[index];
                    }
                }
                if (key === "length") {
                    return target._values.length;
                }
                return undefined;
            },
        });
    }
}

export class Cursor {
    description: any = null;
    lastrowid: any = null;
    rowcount: number = -1;
    _rows: any[] = [];
    _pos: number = 0;

    constructor(public connection: Connection) {
    }

    execute(sql: string, params?: any[]): Cursor {
        const result = this.connection._run(sql, params);
        this.description = result.description;
        this._rows = result.rows;
        this._pos = 0;
        this.lastrowid = result.lastrowid;
        this.rowcount = result.rowcount;
        return this;
    }

    fetchall(): any[] {
        const rows = this._rows.slice(this._pos);
        this._pos = this._rows.length;
        return rows;
    }

    fetchone(): any {
        if (this._pos >= this._rows.length) {
            return null;
        }
        const row = this._rows[this._pos];
        this._pos += 1;
        return row;
    }
}

export class Connection {
    row_factory: any = null;
    _db: DatabaseSync;
    _in_transaction: boolean = false;
    _closed: boolean = false;

    constructor(path: string) {
        this._db = new DatabaseSync(path);
    }

    _wrap(columns: string[], values: any[]): any {
        if (this.row_factory === Row) {
            return new SqliteRow(columns, values);
        }
        return values.slice();
    }

    _ensure_open(): void {
        if (this._closed) {
            throw new Error("Cannot operate on a closed database.");
        }
    }

    _run(sql: string, params?: any[]): any {
        this._ensure_open();
        const kind = sql_kind(sql);
        const bound = params === undefined || params === null ? [] : params;

        if (kind === "begin") {
            if (!this._in_transaction) {
                this._db.exec("BEGIN");
                this._in_transaction = true;
            }
            return { description: null, rows: [], lastrowid: null, rowcount: -1 };
        }
        if (kind === "commit") {
            this.commit();
            return { description: null, rows: [], lastrowid: null, rowcount: -1 };
        }
        if (kind === "rollback") {
            this.rollback();
            return { description: null, rows: [], lastrowid: null, rowcount: -1 };
        }
        if (kind === "dml" && !this._in_transaction) {
            this._db.exec("BEGIN");
            this._in_transaction = true;
        }

        const statement = this._db.prepare(sql);
        if (kind === "dml") {
            const outcome = statement.run(...bound);
            return {
                description: null,
                rows: [],
                lastrowid: normalize(outcome.lastInsertRowid),
                rowcount: Number(outcome.changes),
            };
        }

        const meta = statement.columns();
        const columns: string[] = [];
        for (let i = 0; i < meta.length; i++) {
            columns.push(meta[i].name);
        }
        const raw_rows = statement.all(...bound);
        const rows = [];
        for (let i = 0; i < raw_rows.length; i++) {
            const raw = raw_rows[i];
            const values = [];
            for (let c = 0; c < columns.length; c++) {
                values.push(normalize(raw[columns[c]]));
            }
            rows.push(this._wrap(columns, values));
        }
        const description = [];
        for (let i = 0; i < columns.length; i++) {
            // sqlite3 cursor.description is a sequence of 7-tuples. The tools
            // only read [0], the column name.
            description.push([columns[i], null, null, null, null, null, null]);
        }
        return {
            description: description,
            rows: rows,
            lastrowid: null,
            rowcount: -1,
        };
    }

    execute(sql: string, params?: any[]): Cursor {
        const cursor = new Cursor(this);
        return cursor.execute(sql, params);
    }

    cursor(): Cursor {
        return new Cursor(this);
    }

    // Rows in fetchall order. row_factory selects tuples or Row.
    query(sql: string, params?: any[]): any[] {
        return this.execute(sql, params).fetchall();
    }

    commit(): void {
        this._ensure_open();
        if (this._in_transaction) {
            this._db.exec("COMMIT");
            this._in_transaction = false;
        }
    }

    rollback(): void {
        this._ensure_open();
        if (this._in_transaction) {
            this._db.exec("ROLLBACK");
            this._in_transaction = false;
        }
    }

    close(): void {
        if (this._closed) {
            return;
        }
        if (this._in_transaction) {
            this._db.exec("ROLLBACK");
            this._in_transaction = false;
        }
        this._db.close();
        this._closed = true;
    }
}

export function connect(path: string): Connection {
    return new Connection(path);
}

export function execute(connection: Connection, sql: string, params?: any[]): Cursor {
    return connection.execute(sql, params);
}

export function query(connection: Connection, sql: string, params?: any[]): any[] {
    return connection.query(sql, params);
}

export function commit(connection: Connection): void {
    connection.commit();
}
