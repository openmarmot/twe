// Browser stand-in for node:path. POSIX join/dirname only.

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

function resolve(...parts) {
    return join(...parts);
}

const path = { join, dirname, resolve };

export default path;
export { join, dirname, resolve };
