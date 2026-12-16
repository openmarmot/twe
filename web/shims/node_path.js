// Browser stand-in for node:path. POSIX join/dirname, plus the
// extname/basename/resolve calls image_tool makes.

function join(...parts) {
    const out = [];
    for (const part of parts) {
        if (part === undefined || part === null || part === "") {
            continue;
        }
        out.push(String(part).replace(/\\/g, "/"));
    }
    return out.join("/").replace(/\/+/g, "/");
}

function dirname(value) {
    const text = String(value).replace(/\\/g, "/");
    const cut = text.lastIndexOf("/");
    if (cut <= 0) {
        return cut === 0 ? "/" : ".";
    }
    return text.slice(0, cut);
}

function normalize(text) {
    const abs = text.startsWith("/");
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
    const joined = parts.join("/");
    if (abs) {
        return "/" + joined;
    }
    return joined;
}

function resolve(...parts) {
    let out = "";
    for (const part of parts) {
        if (part === undefined || part === null || part === "") {
            continue;
        }
        const text = String(part).replace(/\\/g, "/");
        if (text.startsWith("/")) {
            out = text;
        } else if (out) {
            out = out.replace(/\/$/, "") + "/" + text;
        } else {
            out = text;
        }
    }
    return normalize(out);
}

function extname(value) {
    const base = String(value).replace(/\\/g, "/").split("/").pop();
    const dot = base.lastIndexOf(".");
    if (dot <= 0) {
        return "";
    }
    return base.slice(dot);
}

function relative(from, to) {
    const fromParts = normalize(String(from).replace(/\\/g, "/")).split("/").filter(Boolean);
    const toParts = normalize(String(to).replace(/\\/g, "/")).split("/").filter(Boolean);
    let index = 0;
    while (index < fromParts.length && index < toParts.length && fromParts[index] === toParts[index]) {
        index += 1;
    }
    const parts = [];
    for (let n = index; n < fromParts.length; n++) {
        parts.push("..");
    }
    for (let n = index; n < toParts.length; n++) {
        parts.push(toParts[n]);
    }
    if (!parts.length) {
        return ".";
    }
    return parts.join("/");
}

function basename(value, suffix) {
    const base = String(value).replace(/\\/g, "/").split("/").pop();
    if (suffix && base.endsWith(suffix)) {
        return base.slice(0, base.length - String(suffix).length);
    }
    return base;
}

const path = { join, dirname, resolve, extname, basename, relative };

export default path;
export { join, dirname, resolve, extname, basename, relative };
