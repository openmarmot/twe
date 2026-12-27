// Browser stand-in for node:url. The tools turn import.meta.url into a
// path and walk parents looking for code/data/game_data.ts. The site may
// be hosted at a subpath, so the document directory is stripped and the
// returned path is site-root relative (/ts_build/code/tools/....js).

function sitePrefix() {
    const doc = globalThis.document;
    if (!doc || !doc.baseURI) {
        return "";
    }
    const base = new URL(".", doc.baseURI);
    let prefix = decodeURIComponent(base.pathname);
    if (prefix.endsWith("/")) {
        prefix = prefix.slice(0, -1);
    }
    return prefix;
}

function fileURLToPath(url) {
    const text = String(url);
    let parsed = null;
    try {
        parsed = new URL(text);
    } catch (_err) {
        return text;
    }
    let pathname = decodeURIComponent(parsed.pathname);
    const prefix = sitePrefix();
    if (prefix && (pathname === prefix || pathname.startsWith(prefix + "/"))) {
        pathname = pathname.slice(prefix.length) || "/";
    }
    return pathname;
}

function pathToFileURL(filePath) {
    const text = String(filePath).replace(/\\/g, "/");
    const path = text.startsWith("/") ? text : "/" + text;
    return new URL("file://" + path);
}

export { fileURLToPath, pathToFileURL };
export default { fileURLToPath, pathToFileURL };
