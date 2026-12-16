/**
 * Static server for the browser port. No packages: node:http only.
 *
 *   npm run build && npm run serve
 *
 * Serves the repo so index.html, ts_build (native ES modules), code/images,
 * and code/engine/object_defs PNGs share one origin. GET /__assets.json is
 * the PNG list the renderer preloads. Directory listings are not exposed.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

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
    let rel = url_path;
    if (rel === "/") {
        rel = "/web/index.html";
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
    console.log("TWE browser  http://" + host + ":" + port + "/");
    console.log("source root  " + root);
});
