/**
 * Static file server for the built site/ directory.
 *
 *   npm run serve
 *
 * Serves site/ the same way an S3 website, CloudFront, or GitHub Pages
 * would: index.html at /, play.html, compiled modules, images, and the
 * pre-generated JSON manifests. There are no dynamic routes.
 * The listen address stays 127.0.0.1.
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const site = path.join(root, "site");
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
    ".ts": "text/plain; charset=utf-8",
};

function safe_path(url_path) {
    const decoded = decodeURIComponent(url_path.split("?")[0]);
    const rel = path.normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, "");
    const full = path.resolve(site, "." + rel);
    if (full !== site && !full.startsWith(site + path.sep)) {
        return null;
    }
    return full;
}

function send(res, status, body, type) {
    res.writeHead(status, {
        "Content-Type": type,
        "Cache-Control": "no-cache",
    });
    res.end(body);
}

if (!fs.existsSync(path.join(site, "index.html"))) {
    console.error("site/ is missing. Run npm run build:site first.");
    process.exit(1);
}

const server = http.createServer((req, res) => {
    const url_path = (req.url || "/").split("?")[0];
    if (url_path === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
    }
    let rel = url_path;
    if (rel === "/" || rel === "") {
        rel = "/index.html";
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
    console.log("static root  " + site);
});
