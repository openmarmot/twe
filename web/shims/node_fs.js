// Browser stand-in for the node:fs imports.
//
// The game only mkdir/writes logs, and those stay no-ops.
// The dev tools look up code/data/game_data.ts and walk code/ for images
// and object-def text. tool_page.ts fills __TWE_FILES (and, for the squad
// tool, __TWE_FILE_BYTES) before the tool runs. A missing cache falls
// back to one sync GET so a direct import still resolves paths.

function mkdirSync() {}

function writeFileSync() {}

let files = null;
let dirs = null;

function toRel(filePath) {
    const text = String(filePath).replace(/\\/g, "/");
    const parts = [];
    for (const part of text.split("/")) {
        if (part === "" || part === ".") {
            continue;
        }
        if (part === "..") {
            parts.pop();
        } else {
            parts.push(part);
        }
    }
    return parts.join("/");
}

function ensure() {
    if (files) {
        return;
    }
    let list = globalThis.__TWE_FILES;
    if (!list) {
        const xhr = new XMLHttpRequest();
        xhr.open("GET", "./__files.json", false);
        xhr.send();
        if (xhr.status === 200) {
            list = JSON.parse(xhr.responseText);
        } else {
            list = [];
        }
    }
    files = new Set();
    dirs = new Set();
    for (const file of list) {
        const rel = String(file).replace(/\\/g, "/").replace(/^\/+/, "");
        files.add(rel);
        const parts = rel.split("/");
        let acc = "";
        for (let i = 0; i < parts.length - 1; i++) {
            acc = acc ? acc + "/" + parts[i] : parts[i];
            dirs.add(acc);
        }
    }
}

function existsSync(filePath) {
    ensure();
    const rel = toRel(filePath);
    return files.has(rel) || dirs.has(rel);
}

function statSync(filePath) {
    ensure();
    const rel = toRel(filePath);
    if (files.has(rel)) {
        return {
            isFile() {
                return true;
            },
            isDirectory() {
                return false;
            },
        };
    }
    if (dirs.has(rel)) {
        return {
            isFile() {
                return false;
            },
            isDirectory() {
                return true;
            },
        };
    }
    const err = new Error("ENOENT: " + filePath);
    err.code = "ENOENT";
    throw err;
}

function childrenOf(rel) {
    const prefix = rel ? rel + "/" : "";
    const dirNames = new Set();
    const fileNames = [];
    for (const file of files) {
        if (rel && file.startsWith(prefix) === false) {
            continue;
        }
        const rest = rel ? file.slice(prefix.length) : file;
        if (!rest) {
            continue;
        }
        const slash = rest.indexOf("/");
        if (slash === -1) {
            fileNames.push(rest);
        } else {
            dirNames.add(rest.slice(0, slash));
        }
    }
    const entries = [];
    const dirList = Array.from(dirNames).sort();
    const fileList = fileNames.sort();
    for (const name of dirList) {
        entries.push({
            name: name,
            isDirectory() {
                return true;
            },
            isFile() {
                return false;
            },
        });
    }
    for (const name of fileList) {
        entries.push({
            name: name,
            isDirectory() {
                return false;
            },
            isFile() {
                return true;
            },
        });
    }
    return entries;
}

function opendirSync(folder) {
    ensure();
    const rel = toRel(folder);
    if (files.has(rel)) {
        throw new Error("ENOTDIR: " + folder);
    }
    const entries = childrenOf(rel);
    let index = 0;
    return {
        readSync() {
            if (index >= entries.length) {
                return null;
            }
            const entry = entries[index];
            index += 1;
            return entry;
        },
        closeSync() {},
    };
}

function syncBytes(rel) {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", "./" + rel, false);
    xhr.overrideMimeType("text/plain; charset=x-user-defined");
    xhr.send();
    if (xhr.status !== 200) {
        return null;
    }
    const text = xhr.responseText || "";
    const bytes = new Uint8Array(text.length);
    for (let i = 0; i < text.length; i++) {
        bytes[i] = text.charCodeAt(i) & 0xff;
    }
    return bytes;
}

function readFileSync(filePath, encoding) {
    ensure();
    const rel = toRel(filePath);
    const cache = globalThis.__TWE_FILE_BYTES;
    let bytes = cache && typeof cache.get === "function" ? cache.get(rel) : null;
    if (!bytes) {
        bytes = syncBytes(rel);
    }
    if (!bytes) {
        const err = new Error("ENOENT: " + filePath);
        err.code = "ENOENT";
        throw err;
    }
    if (encoding === "utf8" || encoding === "utf-8") {
        return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    }
    return bytes;
}

const fs = {
    mkdirSync,
    writeFileSync,
    existsSync,
    readFileSync,
    statSync,
    opendirSync,
};

export default fs;
export { mkdirSync, writeFileSync, existsSync, readFileSync, statSync, opendirSync };
