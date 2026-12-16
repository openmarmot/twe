// Browser stand-in for node:url. The tools turn import.meta.url into a
// path and walk parents looking for code/data/data.sqlite. An http URL's
// pathname is that path (/ts_build/code/tools/....js).

function fileURLToPath(url) {
    const text = String(url);
    let parsed = null;
    try {
        parsed = new URL(text);
    } catch (_err) {
        return text;
    }
    return decodeURIComponent(parsed.pathname);
}

function pathToFileURL(filePath) {
    const text = String(filePath).replace(/\\/g, "/");
    const path = text.startsWith("/") ? text : "/" + text;
    return new URL("file://" + path);
}

export { fileURLToPath, pathToFileURL };
export default { fileURLToPath, pathToFileURL };
