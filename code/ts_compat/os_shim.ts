/**
 * The os / os.path calls graphics_2d_pygame.ts makes.
 *
 * Node uses node:fs. The browser has no filesystem: prepare_browser_assets()
 * fetches ./__assets.json (written by web/build_site.mjs) and image files,
 * and walk() replays that listing. Paths stay POSIX with a leading slash
 * so walk and image keys stay stable. Fetches resolve against the page.
 */

const node_env = typeof process !== "undefined" && process.versions != null && process.versions.node != null;

let node_fs: any = null;
let node_path: any = null;

if (node_env) {
    node_fs = await import("node:fs");
    node_path = await import("node:path");
}

// Repo-relative PNG paths, forward slashes, no leading slash.
let browser_files: string[] | null = null;

export function is_node(): boolean {
    return node_env;
}

function file_url_to_path(url: string): string {
    const parsed = new URL(url);
    let pathname = decodeURIComponent(parsed.pathname);
    if (/^\/[A-Za-z]:\//.test(pathname)) {
        pathname = pathname.slice(1);
    }
    return pathname;
}

export function norm_path(value: string): string {
    const absolute = value.startsWith("/");
    const parts: string[] = [];
    const chunks = value.split(/[/\\]/);
    for (const part of chunks) {
        if (part === "" || part === ".") {
            continue;
        }
        if (part === "..") {
            parts.pop();
        } else {
            parts.push(part);
        }
    }
    const joined = parts.join("/");
    if (absolute) {
        return "/" + joined;
    }
    return joined;
}

export const path = {
    join(...parts: string[]): string {
        if (node_env) {
            return node_path.join(...parts);
        }
        return norm_path(parts.join("/"));
    },

    dirname(value: string): string {
        if (node_env) {
            return node_path.dirname(value);
        }
        const normal = norm_path(value);
        const cut = normal.lastIndexOf("/");
        if (cut <= 0) {
            return cut === 0 ? "/" : ".";
        }
        return normal.slice(0, cut);
    },

    abspath(value: string): string {
        if (node_env) {
            return node_path.resolve(value);
        }
        if (value.startsWith("/")) {
            return norm_path(value);
        }
        return norm_path("/" + value);
    },

    splitext(value: string): [string, string] {
        const base = value.split(/[/\\]/).pop() || "";
        const dot = base.lastIndexOf(".");
        if (dot <= 0) {
            return [value, ""];
        }
        const ext = base.slice(dot);
        return [value.slice(0, value.length - ext.length), ext];
    },

    isdir(value: string): boolean {
        if (node_env) {
            try {
                return node_fs.statSync(value).isDirectory();
            } catch (_err) {
                return false;
            }
        }
        if (!browser_files) {
            return false;
        }
        const prefix = norm_path(value).replace(/\/$/, "");
        const rel = prefix.startsWith("/") ? prefix.slice(1) : prefix;
        for (const file of browser_files) {
            if (file === rel || file.startsWith(rel + "/")) {
                return true;
            }
        }
        return false;
    },
};

export function makedirs(folder: string, options?: { exist_ok?: boolean }): void {
    if (!node_env) {
        return;
    }
    node_fs.mkdirSync(folder, { recursive: !!(options && options.exist_ok) || true });
}

interface DirNode {
    dirs: Map<string, DirNode>;
    files: string[];
}

function walk_tree(root: string, node: DirNode, out: Array<[string, string[], string[]]>): void {
    const dir_names: string[] = [];
    for (const name of node.dirs.keys()) {
        if (name !== "__pycache__") {
            dir_names.push(name);
        }
    }
    out.push([root, dir_names, node.files.slice()]);
    for (const name of dir_names) {
        const child = node.dirs.get(name);
        const next = root === "/" ? "/" + name : root + "/" + name;
        walk_tree(next, child, out);
    }
}

function walk_manifest(folder: string): Array<[string, string[], string[]]> {
    const prefix = norm_path(folder).replace(/\/$/, "");
    const rel_prefix = prefix.startsWith("/") ? prefix.slice(1) : prefix;
    const root_node: DirNode = { dirs: new Map(), files: [] };
    const files = browser_files || [];
    for (const file of files) {
        if (file !== rel_prefix && file.startsWith(rel_prefix + "/") === false) {
            continue;
        }
        const rest = file.slice(rel_prefix.length).replace(/^\//, "");
        const pieces = rest.split("/");
        let node = root_node;
        for (let i = 0; i < pieces.length - 1; i++) {
            const piece = pieces[i];
            if (piece === "__pycache__") {
                node = null;
                break;
            }
            if (!node.dirs.has(piece)) {
                node.dirs.set(piece, { dirs: new Map(), files: [] });
            }
            node = node.dirs.get(piece);
        }
        if (node) {
            node.files.push(pieces[pieces.length - 1]);
        }
    }
    const frames: Array<[string, string[], string[]]> = [];
    walk_tree(prefix, root_node, frames);
    return frames;
}

export function walk(folder: string): Array<[string, string[], string[]]> {
    if (!node_env) {
        return walk_manifest(folder);
    }
    const frames: Array<[string, string[], string[]]> = [];
    const visit = (dir: string) => {
        let entries: string[] = [];
        try {
            entries = node_fs.readdirSync(dir);
        } catch (_err) {
            frames.push([dir, [], []]);
            return;
        }
        const dirs: string[] = [];
        const files: string[] = [];
        for (const name of entries) {
            if (name === "__pycache__") {
                continue;
            }
            const full = node_path.join(dir, name);
            let stat = null;
            try {
                stat = node_fs.statSync(full);
            } catch (_err) {
                continue;
            }
            if (stat.isDirectory()) {
                dirs.push(name);
            } else {
                files.push(name);
            }
        }
        frames.push([dir, dirs, files]);
        for (const name of dirs) {
            visit(node_path.join(dir, name));
        }
    };
    visit(folder);
    return frames;
}

export function read_bytes(file_path: string): Uint8Array | null {
    if (!node_env) {
        return null;
    }
    return node_fs.readFileSync(file_path);
}

export function write_bytes(file_path: string, bytes: Uint8Array): void {
    if (!node_env) {
        return;
    }
    node_fs.writeFileSync(file_path, bytes);
}

// Compiled modules live in ts_build/. Images live in the source tree.
// import.meta.url of graphics_2d_pygame.js is ts_build/code/engine/...
export function engine_dir_from_meta(meta_url: string): string {
    if (!node_env) {
        const pathname = new URL(meta_url).pathname;
        const marker = "/code/engine";
        const idx = pathname.lastIndexOf(marker);
        if (idx !== -1) {
            return marker;
        }
        const rewritten = pathname.replace("/ts_build/", "/");
        const cut = rewritten.lastIndexOf("/");
        return cut <= 0 ? "/" : rewritten.slice(0, cut);
    }
    const here = node_path.dirname(file_url_to_path(meta_url));
    const repo = node_path.resolve(here, "../../..");
    return node_path.join(repo, "code", "engine");
}

// Resolve a site-relative path against the current page so the same
// files work at a bucket root and under a subpath such as /twe/.
export function browser_fetch_url(rel: string): string {
    const clean = String(rel).replace(/^\.\//, "").replace(/^\/+/, "");
    const doc = (globalThis as any).document;
    if (doc && doc.baseURI) {
        return new URL("./" + clean, doc.baseURI).href;
    }
    return "./" + clean;
}

export async function prepare_browser_assets(): Promise<number> {
    if (node_env) {
        return 0;
    }
    const response = await fetch(browser_fetch_url("__assets.json"));
    if (!response.ok) {
        throw new Error("asset index ./__assets.json was not served (" + response.status + ")");
    }
    browser_files = await response.json();
    return browser_files.length;
}

export function browser_asset_list(): string[] {
    return browser_files ? browser_files.slice() : [];
}
