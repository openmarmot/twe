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
 *
 * In the browser there is no node:sqlite. connect() reads the bundled
 * game_data.ts tables in memory (SELECT and PRAGMA query_only only).
 * Node keeps using node:sqlite in-process, including query_check.
 */

import { DatabaseSync } from "node:sqlite";

import { names, projectile_data, scenario_data, squad_data } from "../data/game_data.js";

// Node uses node:sqlite directly. A page has no sqlite module, so the
// browser path answers the same SELECTs from game_data.ts.
const IS_NODE = typeof process !== "undefined" && process.versions != null && process.versions.node != null;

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

    constructor(public connection: any) {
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

const STATIC_TABLES: Record<string, { columns: string[], rows: any[] }> = {
    names: {
        columns: ["id", "ethnicity", "name_type", "name"],
        rows: with_row_ids(names),
    },
    projectile_data: {
        columns: [
            "id", "name", "diameter", "projectile_material", "case_material",
            "grain_weight", "velocity", "contact_effect", "shrapnel_count",
            "explosion_radius", "use", "notes", "0", "500", "1000", "1500",
            "2000", "2500", "3000", "3500", "4000", "4500", "5000",
            "he_filler_grams", "fragment_range",
        ],
        rows: with_row_ids(projectile_data),
    },
    squad_data: {
        columns: ["faction", "name", "type", "cost", "members", "chance_1944", "chance_1945"],
        rows: squad_data,
    },
    scenario_data: {
        columns: [
            "id", "sort_order", "name", "description", "year",
            "attacking_faction", "defending_faction", "map_areas",
            "german_squads", "soviet_squads", "german_random_points",
            "soviet_random_points",
        ],
        rows: with_row_ids(scenario_data),
    },
};

function with_row_ids(rows: any[]): any[] {
    const out = [];
    for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (row && row.id !== undefined) {
            out.push(row);
            continue;
        }
        const copy: any = { id: i + 1 };
        const keys = Object.keys(row);
        for (let k = 0; k < keys.length; k++) {
            copy[keys[k]] = row[keys[k]];
        }
        out.push(copy);
    }
    return out;
}

function sql_ident(name: string): string {
    return String(name).replace(/^["'`\[]|["'`\]]$/g, "");
}

function compare_values(left: any, right: any): number {
    if (left === right) {
        return 0;
    }
    if (left == null) {
        return -1;
    }
    if (right == null) {
        return 1;
    }
    if (typeof left === "number" && typeof right === "number") {
        return left - right;
    }
    const ls = String(left);
    const rs = String(right);
    if (ls < rs) {
        return -1;
    }
    if (ls > rs) {
        return 1;
    }
    return 0;
}

function parse_literal(token: string, params: any[], cursor: { i: number }): any {
    const text = token.trim();
    if (text === "?") {
        const value = params[cursor.i];
        cursor.i += 1;
        return value;
    }
    if ((text.startsWith("'") && text.endsWith("'")) || (text.startsWith("\"") && text.endsWith("\""))) {
        return text.slice(1, -1).replace(/''/g, "'");
    }
    if (/^-?\d+(\.\d+)?$/.test(text)) {
        return Number(text);
    }
    if (/^null$/i.test(text)) {
        return null;
    }
    return text;
}

function row_matches(row: any, where: string, params: any[]): boolean {
    const text = where.trim();
    if (!text) {
        return true;
    }
    const parts = text.split(/\s+AND\s+/i);
    const cursor = { i: 0 };
    for (let i = 0; i < parts.length; i++) {
        const match = parts[i].trim().match(/^([A-Za-z_][A-Za-z0-9_]*|"[^"]+"|\[[^\]]+\])\s*=\s*(.+)$/);
        if (!match) {
            throw new Error("unsupported WHERE: " + where);
        }
        const column = sql_ident(match[1]);
        const expected = parse_literal(match[2], params, cursor);
        if (row[column] !== expected) {
            return false;
        }
    }
    return true;
}

function sort_rows(rows: any[], order: string): void {
    if (!order) {
        return;
    }
    const keys = [];
    const parts = order.split(",");
    for (let i = 0; i < parts.length; i++) {
        const piece = parts[i].trim();
        const desc = /\s+DESC$/i.test(piece);
        const column = sql_ident(piece.replace(/\s+(ASC|DESC)$/i, ""));
        keys.push({ column: column, desc: desc });
    }
    rows.sort((a, b) => {
        for (let i = 0; i < keys.length; i++) {
            const cmp = compare_values(a[keys[i].column], b[keys[i].column]);
            if (cmp !== 0) {
                return keys[i].desc ? -cmp : cmp;
            }
        }
        return 0;
    });
}

function master_rows(where: string, params: any[]): any[] {
    const tables = Object.keys(STATIC_TABLES);
    const out = [];
    for (let i = 0; i < tables.length; i++) {
        const record = { type: "table", name: tables[i], tbl_name: tables[i] };
        if (where && !row_matches(record, where, params)) {
            continue;
        }
        out.push(record);
    }
    return out;
}

// Browser tools call this through BrowserConnection. Tests call it directly.
export function query_static_tables(sql: string, params?: any[]): { columns: string[], rows: any[][] } {
    const bound = params === undefined || params === null ? [] : params;
    const text = String(sql || "").trim().replace(/;+\s*$/g, "");
    if (!text) {
        throw new Error("empty sql");
    }
    if (text.indexOf(";") !== -1) {
        throw new Error("only one statement is allowed");
    }
    if (/^pragma\s+query_only\b/i.test(text)) {
        return { columns: [], rows: [] };
    }
    const select = text.match(/^SELECT\s+(.+?)\s+FROM\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s+WHERE\s+(.+?))?(?:\s+ORDER\s+BY\s+(.+))?$/i);
    if (!select) {
        throw new Error("only SELECT and PRAGMA query_only are allowed");
    }
    const wanted = select[1].trim();
    const table_name = select[2];
    const where = select[3] ? select[3].trim() : "";
    const order = select[4] ? select[4].trim() : "";

    let source_rows: any[] = [];
    let source_columns: string[] = [];
    if (table_name.toLowerCase() === "sqlite_master") {
        source_rows = master_rows(where, bound);
        source_columns = ["type", "name", "tbl_name"];
    } else {
        const table = STATIC_TABLES[table_name];
        if (!table) {
            throw new Error("no such table: " + table_name);
        }
        source_columns = table.columns.slice();
        for (let i = 0; i < table.rows.length; i++) {
            if (row_matches(table.rows[i], where, bound)) {
                source_rows.push(table.rows[i]);
            }
        }
    }
    sort_rows(source_rows, order);

    let columns: string[] = [];
    if (wanted === "*") {
        columns = source_columns.slice();
    } else {
        const parts = wanted.split(",");
        for (let i = 0; i < parts.length; i++) {
            columns.push(sql_ident(parts[i].trim()));
        }
    }
    const rows = [];
    for (let r = 0; r < source_rows.length; r++) {
        const values = [];
        for (let c = 0; c < columns.length; c++) {
            values.push(source_rows[r][columns[c]]);
        }
        rows.push(values);
    }
    return { columns: columns, rows: rows };
}

// Same cursor the Node connection uses. Queries read game_data.ts.
class BrowserConnection {
    row_factory: any = null;
    _path: string;
    _closed: boolean = false;

    constructor(path: string) {
        this._path = path;
    }

    _ensure_open(): void {
        if (this._closed) {
            throw new Error("Cannot operate on a closed database.");
        }
    }

    _run(sql: string, params?: any[]): any {
        this._ensure_open();
        const bound = params === undefined || params === null ? [] : params;
        const payload = query_static_tables(sql, bound);
        const columns: string[] = payload.columns || [];
        const raw_rows: any[] = payload.rows || [];
        const rows = [];
        for (let i = 0; i < raw_rows.length; i++) {
            rows.push(wrap_row(this.row_factory, columns, raw_rows[i]));
        }
        let description: any = null;
        if (columns.length) {
            description = [];
            for (let i = 0; i < columns.length; i++) {
                description.push([columns[i], null, null, null, null, null, null]);
            }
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

    query(sql: string, params?: any[]): any[] {
        return this.execute(sql, params).fetchall();
    }

    commit(): void {
        this._ensure_open();
    }

    rollback(): void {
        this._ensure_open();
    }

    close(): void {
        this._closed = true;
    }
}

function wrap_row(row_factory: any, columns: string[], values: any[]): any {
    if (row_factory === Row) {
        return new SqliteRow(columns, values);
    }
    return values.slice();
}

export function connect(path: string): any {
    if (!IS_NODE) {
        return new BrowserConnection(path);
    }
    return new Connection(path);
}

export function execute(connection: any, sql: string, params?: any[]): Cursor {
    return connection.execute(sql, params);
}

export function query(connection: any, sql: string, params?: any[]): any[] {
    return connection.query(sql, params);
}

export function commit(connection: any): void {
    connection.commit();
}
