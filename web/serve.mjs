/**
 * Static server for the browser port. No packages: node:http only.
 *
 *   npm run build && npm run serve
 *
 * Serves the repo so the launcher (web/index.html at /), the game
 * (web/play.html at /play.html), ts_build (native ES modules), code/images,
 * and code/engine/object_defs PNGs share one origin. GET /__assets.json is
 * the PNG list the renderer preloads. GET /__files.json is every file under
 * code/ (the dev tools walk that tree). GET /__objects.json is the
 * register_object() names under code/engine/object_defs (what the registry
 * holds once world_builder loads). POST /__sql runs a read-only statement
 * against code/data/data.sqlite. Directory listings are not exposed.
 * The listen address stays 127.0.0.1.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

import { sql_allowed } from "./sql_guard.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const port = Number(process.env.PORT || 8080);
const host = process.env.HOST || "127.0.0.1";

const TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".map": "application/json",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".gif": "image/gif",
    ".svg": "image/svg+xml",
    ".txt": "text/plain; charset=utf-8",
    ".ttf": "font/ttf",
    ".sqlite": "application/octet-stream",
    ".wasm": "application/wasm",
};

const BLOCKED = new Set([".git", "node_modules"]);

function blocked(rel) {
    const parts = rel.split(/[/\\]/);
    for (const part of parts) {
        if (BLOCKED.has(part)) {
            return true;
        }
    }
    return false;
}

function safe_path(url_path) {
    const decoded = decodeURIComponent(url_path.split("?")[0]);
    const rel = path.normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, "");
    const full = path.resolve(root, "." + rel);
    if (full !== root && !full.startsWith(root + path.sep)) {
        return null;
    }
    if (blocked(path.relative(root, full))) {
        return null;
    }
    return full;
}

function collect_pngs(dir, out) {
    let entries = [];
    try {
        entries = fs.readdirSync(dir);
    } catch (_err) {
        return;
    }
    const dirs = [];
    const files = [];
    for (const name of entries) {
        if (name === "__pycache__" || BLOCKED.has(name)) {
            continue;
        }
        const full = path.join(dir, name);
        let stat = null;
        try {
            stat = fs.statSync(full);
        } catch (_err) {
            continue;
        }
        if (stat.isDirectory()) {
            dirs.push(name);
        } else if (name.toLowerCase().endsWith(".png")) {
            files.push(name);
        }
    }
    for (const name of files) {
        const full = path.join(dir, name);
        const rel = path.relative(root, full).split(path.sep).join("/");
        out.push(rel);
    }
    for (const name of dirs) {
        collect_pngs(path.join(dir, name), out);
    }
}

function asset_index() {
    const out = [];
    collect_pngs(path.join(root, "code"), out);
    return out;
}

function collect_files(dir, out) {
    let entries = [];
    try {
        entries = fs.readdirSync(dir);
    } catch (_err) {
        return;
    }
    const dirs = [];
    const files = [];
    for (const name of entries) {
        if (name === "__pycache__" || BLOCKED.has(name)) {
            continue;
        }
        const full = path.join(dir, name);
        let stat = null;
        try {
            stat = fs.statSync(full);
        } catch (_err) {
            continue;
        }
        if (stat.isDirectory()) {
            dirs.push(name);
        } else if (stat.isFile()) {
            files.push(name);
        }
    }
    for (const name of files) {
        const full = path.join(dir, name);
        const rel = path.relative(root, full).split(path.sep).join("/");
        out.push(rel);
    }
    for (const name of dirs) {
        collect_files(path.join(dir, name), out);
    }
}

function file_index() {
    const out = [];
    collect_files(path.join(root, "code"), out);
    return out;
}

function collect_object_names(dir, out) {
    let entries = [];
    try {
        entries = fs.readdirSync(dir);
    } catch (_err) {
        return;
    }
    const dirs = [];
    const files = [];
    for (const name of entries) {
        if (name === "__pycache__" || BLOCKED.has(name)) {
            continue;
        }
        const full = path.join(dir, name);
        let stat = null;
        try {
            stat = fs.statSync(full);
        } catch (_err) {
            continue;
        }
        if (stat.isDirectory()) {
            dirs.push(name);
        } else if (name.endsWith(".ts")) {
            files.push(name);
        }
    }
    for (const name of files) {
        let text = "";
        try {
            text = fs.readFileSync(path.join(dir, name), "utf8");
        } catch (_err) {
            continue;
        }
        const re = /register_object\(\s*["']([^"']+)["']\s*\)/g;
        let match = re.exec(text);
        while (match) {
            out.add(match[1]);
            match = re.exec(text);
        }
    }
    for (const name of dirs) {
        collect_object_names(path.join(dir, name), out);
    }
}

function object_index() {
    const names = new Set();
    collect_object_names(path.join(root, "code", "engine", "object_defs"), names);
    return Array.from(names).sort();
}

let game_db = null;

function open_game_db() {
    if (game_db) {
        return game_db;
    }
    const file = path.join(root, "code", "data", "data.sqlite");
    game_db = new DatabaseSync(file, { readOnly: true });
    game_db.exec("PRAGMA query_only = ON");
    return game_db;
}

function normalize_sql(value) {
    if (typeof value === "bigint") {
        const as_number = Number(value);
        if (BigInt(as_number) === value) {
            return as_number;
        }
        return value.toString();
    }
    return value;
}

function read_body(req, limit) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let size = 0;
        req.on("data", (chunk) => {
            size += chunk.length;
            if (size > limit) {
                reject(new Error("body too large"));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on("end", () => {
            resolve(Buffer.concat(chunks).toString("utf8"));
        });
        req.on("error", reject);
    });
}

function run_sql(sql, params) {
    const db = open_game_db();
    const statement = db.prepare(sql);
    let columns = [];
    try {
        const meta = statement.columns();
        for (const column of meta) {
            columns.push(column.name);
        }
    } catch (_err) {
        columns = [];
    }
    const bound = params || [];
    let raw = [];
    if (columns.length) {
        raw = statement.all(...bound);
    } else {
        try {
            raw = statement.all(...bound);
            if (raw.length && columns.length === 0) {
                columns = Object.keys(raw[0]);
            }
        } catch (_err) {
            statement.run(...bound);
            raw = [];
        }
    }
    const rows = [];
    for (const record of raw) {
        const values = [];
        for (const name of columns) {
            values.push(normalize_sql(record[name]));
        }
        rows.push(values);
    }
    return { columns: columns, rows: rows };
}

function send(res, status, body, type) {
    res.writeHead(status, {
        "Content-Type": type,
        "Cache-Control": "no-cache",
    });
    res.end(body);
}

const server = http.createServer((req, res) => {
    const url_path = (req.url || "/").split("?")[0];
    if (url_path === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
    }
    if (url_path === "/__assets.json") {
        send(res, 200, JSON.stringify(asset_index()), "application/json; charset=utf-8");
        return;
    }
    if (url_path === "/__files.json") {
        send(res, 200, JSON.stringify(file_index()), "application/json; charset=utf-8");
        return;
    }
    if (url_path === "/__objects.json") {
        send(res, 200, JSON.stringify(object_index()), "application/json; charset=utf-8");
        return;
    }
    if (url_path === "/__sql") {
        if (req.method !== "POST") {
            send(res, 405, "POST only", "text/plain; charset=utf-8");
            return;
        }
        read_body(req, 1000000).then((text) => {
            let body = null;
            try {
                body = JSON.parse(text || "{}");
            } catch (_err) {
                send(res, 400, "invalid json", "text/plain; charset=utf-8");
                return;
            }
            const sql = body && body.sql;
            const params = body && body.params !== undefined ? body.params : [];
            if (!sql_allowed(sql)) {
                send(res, 400, "only SELECT and PRAGMA query_only are allowed", "text/plain; charset=utf-8");
                return;
            }
            if (!Array.isArray(params)) {
                send(res, 400, "params must be an array", "text/plain; charset=utf-8");
                return;
            }
            try {
                const result = run_sql(sql, params);
                send(res, 200, JSON.stringify(result), "application/json; charset=utf-8");
            } catch (err) {
                send(res, 400, String(err && err.message ? err.message : err), "text/plain; charset=utf-8");
            }
        }).catch((err) => {
            send(res, 400, String(err && err.message ? err.message : err), "text/plain; charset=utf-8");
        });
        return;
    }
    let rel = url_path;
    if (rel === "/" || rel === "/index.html") {
        rel = "/web/index.html";
    } else if (rel === "/play.html") {
        rel = "/web/play.html";
    }
    const full = safe_path(rel);
    if (!full) {
        send(res, 403, "forbidden", "text/plain; charset=utf-8");
        return;
    }
    fs.stat(full, (err, stat) => {
        if (err || !stat.isFile()) {
            send(res, 404, "not found", "text/plain; charset=utf-8");
            return;
        }
        const ext = path.extname(full).toLowerCase();
        const type = TYPES[ext] || "application/octet-stream";
        res.writeHead(200, {
            "Content-Type": type,
            "Cache-Control": "no-cache",
        });
        fs.createReadStream(full).pipe(res);
    });
});

server.listen(port, host, () => {
    console.log("TWE launcher http://" + host + ":" + port + "/");
    console.log("game         http://" + host + ":" + port + "/play.html");
    console.log("source root  " + root);
});
