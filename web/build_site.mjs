/**
 * Build a self-contained static site/ directory.
 *
 * Node built-ins only. Run after tsc:
 *   npm run build:site
 *
 * The output is hostable from an S3 bucket, CloudFront, GitHub Pages, or
 * any static file server. There are no dynamic endpoints.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const site = path.join(root, "site");
const BLOCKED = new Set([".git", "node_modules", "__pycache__"]);

function rm_site() {
    fs.rmSync(site, { recursive: true, force: true });
    fs.mkdirSync(site, { recursive: true });
}

function copy_file(from, to) {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to);
}

function copy_tree(from_dir, to_dir, keep) {
    let entries = [];
    try {
        entries = fs.readdirSync(from_dir);
    } catch (_err) {
        return;
    }
    for (const name of entries) {
        if (BLOCKED.has(name)) {
            continue;
        }
        const from = path.join(from_dir, name);
        let stat = null;
        try {
            stat = fs.statSync(from);
        } catch (_err) {
            continue;
        }
        const to = path.join(to_dir, name);
        if (stat.isDirectory()) {
            copy_tree(from, to, keep);
        } else if (stat.isFile() && (!keep || keep(from, name))) {
            copy_file(from, to);
        }
    }
}

function collect_files(dir, out, pred) {
    let entries = [];
    try {
        entries = fs.readdirSync(dir);
    } catch (_err) {
        return;
    }
    const dirs = [];
    const files = [];
    for (const name of entries) {
        if (BLOCKED.has(name)) {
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
        } else if (stat.isFile() && (!pred || pred(name))) {
            files.push(name);
        }
    }
    files.sort();
    dirs.sort();
    for (const name of files) {
        const full = path.join(dir, name);
        const rel = path.relative(site, full).split(path.sep).join("/");
        out.push(rel);
    }
    for (const name of dirs) {
        collect_files(path.join(dir, name), out, pred);
    }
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
        if (BLOCKED.has(name)) {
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
    files.sort();
    dirs.sort();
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

function write_json(name, value) {
    fs.writeFileSync(path.join(site, name), JSON.stringify(value));
}

function require_build() {
    const entry = path.join(root, "ts_build", "code", "twe.js");
    if (!fs.existsSync(entry)) {
        throw new Error("ts_build/code/twe.js is missing. Run tsc before web/build_site.mjs.");
    }
}

require_build();
rm_site();

copy_file(path.join(root, "web", "index.html"), path.join(site, "index.html"));
copy_file(path.join(root, "web", "play.html"), path.join(site, "play.html"));
copy_tree(path.join(root, "web", "shims"), path.join(site, "web", "shims"));

copy_tree(path.join(root, "ts_build", "code"), path.join(site, "ts_build", "code"));

copy_tree(path.join(root, "code"), path.join(site, "code"), (_from, name) => {
    return name.toLowerCase().endsWith(".png");
});
copy_tree(
    path.join(root, "code", "engine", "object_defs"),
    path.join(site, "code", "engine", "object_defs"),
    (_from, name) => name.endsWith(".ts")
);
// Marker the browser tools look up when they walk parents for code/.
copy_file(
    path.join(root, "code", "data", "game_data.ts"),
    path.join(site, "code", "data", "game_data.ts")
);

const assets = [];
collect_files(path.join(site, "code"), assets, (name) => name.toLowerCase().endsWith(".png"));
write_json("__assets.json", assets);

const files = [];
collect_files(path.join(site, "code"), files);
write_json("__files.json", files);

const names = new Set();
collect_object_names(path.join(root, "code", "engine", "object_defs"), names);
write_json("__objects.json", Array.from(names).sort());

console.log("static site written to " + site);
console.log("  assets " + assets.length);
console.log("  files  " + files.length);
console.log("  objects " + names.size);
