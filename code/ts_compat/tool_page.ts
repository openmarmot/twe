/**
 * Browser entry for the developer tools.
 *
 * play.html?tool=squad_data_tool
 * play.html?tool=projectile_data_tool
 * play.html?tool=image_tool&object=german_stug_iii_ausf_g
 *
 * The tools query game_data.ts and the filesystem synchronously. This module
 * fills the browser file cache, preloads PNGs for the image tool, then
 * calls the same main() Node runs.
 */

const G: any = globalThis;

function page_url(rel: string): string {
    const clean = String(rel).replace(/^\.\//, "").replace(/^\/+/, "");
    if (G.document && G.document.baseURI) {
        return new URL("./" + clean, G.document.baseURI).href;
    }
    return "./" + clean;
}

async function load_file_list(): Promise<string[]> {
    const response = await fetch(page_url("__files.json"));
    if (!response.ok) {
        throw new Error("file index ./__files.json was not served (" + response.status + ")");
    }
    const list = await response.json();
    G.__TWE_FILES = list;
    return list;
}

async function load_definition_sources(list: string[]): Promise<void> {
    const sources = [];
    for (let i = 0; i < list.length; i++) {
        if (list[i].indexOf("object_defs/") !== -1 && list[i].endsWith(".ts")) {
            sources.push(list[i]);
        }
    }
    const bytes = new Map<string, Uint8Array>();
    const queue = sources.slice();
    const workers = [];
    const pull = async () => {
        while (queue.length) {
            const rel = queue.pop();
            const response = await fetch(page_url(rel));
            if (!response.ok) {
                throw new Error("missing " + rel);
            }
            bytes.set(rel, new Uint8Array(await response.arrayBuffer()));
        }
    };
    const width = 16;
    for (let i = 0; i < width; i++) {
        workers.push(pull());
    }
    await Promise.all(workers);
    G.__TWE_FILE_BYTES = bytes;
}

export async function run_tool(name: string): Promise<void> {
    const params = new URLSearchParams(G.location ? G.location.search : "");
    const list = await load_file_list();
    if (name === "squad_data_tool") {
        await load_definition_sources(list);
        const mod = await import("../tools/squad_data_tool.js");
        mod.main([]);
        return;
    }
    if (name === "projectile_data_tool") {
        const mod = await import("../tools/projectile_data_tool.js");
        mod.main([]);
        return;
    }
    if (name === "image_tool") {
        await load_definition_sources(list);
        const os_shim = await import("./os_shim.js");
        const pygame = await import("./pygame_shim.js");
        await os_shim.prepare_browser_assets();
        const images = os_shim.browser_asset_list();
        for (let i = 0; i < images.length; i++) {
            await pygame.image.preload(images[i]);
        }
        const mod = await import("../tools/image_tool.js");
        const object_type = params.get("object") || "german_stug_iii_ausf_g";
        mod.main([object_type]);
        return;
    }
    throw new Error("unknown tool " + name);
}
