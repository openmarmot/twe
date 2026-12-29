/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Shared browser chrome for the squad and projectile data tools.
 * Dark HTML side panel, copy buttons, pending-change undo, and File
 * System Access saves. Hit testing lives here so these tools do not
 * depend on pygame.Rect.collidepoint.
 */

import fs from "node:fs";

import { file_system_access_supported } from "./image_tool_patcher.js";
import {
    GAME_DATA_PATH,
    GameDataPatch,
    SQUAD_FIELDS,
    PROJECTILE_FIELDS,
    apply_row_updates,
    changed_field_summary,
    disk_fields_match,
    find_table_row,
} from "./game_data_patcher.js";

const G: any = globalThis;

export const STUDIO_STYLE = `
:root {
  --bg: #181c20;
  --card: #22282f;
  --card-alt: #1c2228;
  --border: #38424d;
  --header: #14181c;
  --text: #e8ecf0;
  --label: #94a0ac;
  --muted: #707c88;
  --green: #56c47a;
  --amber: #e6b048;
  --red: #e85454;
  --pill: #12161a;
  --tab: #345c80;
}
html, body.data-tool-studio {
  margin: 0;
  height: 100%;
  background: var(--bg);
  color: var(--text);
  font-family: "Segoe UI", sans-serif;
  overflow: hidden;
}
body.data-tool-studio #twe {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}
body.data-tool-studio canvas {
  margin: 0;
  flex: 1 1 auto;
  min-width: 0;
  width: auto !important;
  height: 100% !important;
  background: #2a2e32;
}
body.data-tool-studio.table-mode canvas {
  display: none !important;
}
#data-tool-main {
  display: none;
  flex: 1 1 auto;
  min-width: 0;
  height: 100%;
  overflow: auto;
  background: #181c20;
  padding: 10px 12px;
  box-sizing: border-box;
}
body.data-tool-studio.table-mode #data-tool-main {
  display: block;
}
#data-tool-main table.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
#data-tool-main table.data-table th,
#data-tool-main table.data-table td {
  text-align: left;
  padding: 5px 8px;
  border-bottom: 1px solid var(--border);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 280px;
}
#data-tool-main table.data-table th {
  position: sticky;
  top: 0;
  background: #14181c;
  cursor: pointer;
  color: var(--label);
}
#data-tool-main table.data-table tr.active td {
  background: #345c80;
  color: #fff;
}
#data-tool-main table.data-table tr.marked td:first-child {
  font-weight: 600;
}
#data-tool-main table.data-table tbody tr { cursor: pointer; }
#data-tool-main table.data-table tbody tr:hover td { background: #1c2228; }
#data-tool-panel {
  flex: 0 0 380px;
  width: 380px;
  min-width: 380px;
  max-width: 380px;
  height: 100%;
  overflow: auto;
  background: var(--header);
  border-left: 1px solid var(--border);
  box-sizing: border-box;
  padding: 8px 10px 16px;
}
#data-tool-panel h1 {
  font-size: 15px;
  margin: 0 0 8px;
  letter-spacing: 0.04em;
}
#data-tool-panel h2 {
  font-size: 12px;
  margin: 14px 0 6px;
  color: var(--label);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}
#data-tool-panel .card {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 8px;
  margin-bottom: 8px;
}
#data-tool-panel label { color: var(--label); font-size: 12px; }
#data-tool-panel input, #data-tool-panel select, #data-tool-panel button, #data-tool-panel textarea {
  font: inherit;
  color: var(--text);
  background: var(--pill);
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 4px 6px;
}
#data-tool-panel button { cursor: pointer; }
#data-tool-panel button:hover { border-color: var(--amber); }
#data-tool-panel button.primary { background: var(--tab); }
#data-tool-panel button:disabled { opacity: 0.45; cursor: not-allowed; }
#data-tool-panel button.active, #data-tool-panel .filters button.active {
  background: var(--tab);
  border-color: var(--amber);
  color: #fff;
}
#data-tool-panel .filters button {
  padding: 2px 6px;
  font-size: 11px;
}
#data-tool-panel .row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
#data-tool-panel .grow { flex: 1; min-width: 0; }
#data-tool-panel .muted { color: var(--muted); font-size: 12px; }
#data-tool-panel .list {
  max-height: 132px;
  overflow: auto;
}
#data-tool-panel .list.rounds {
  max-height: 240px;
}
#data-tool-panel .item, #data-tool-panel .change {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  padding: 3px 6px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  white-space: nowrap;
}
#data-tool-panel .item span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
#data-tool-panel .item span.swatch {
  flex: 0 0 8px;
  width: 8px;
  height: 8px;
  border-radius: 2px;
  background: transparent;
  align-self: center;
}
#data-tool-panel .item span.name {
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  flex: 1;
}
#data-tool-panel .plotted-chips {
  margin: 4px 0 2px;
}
#data-tool-panel .plotted-chips .chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 6px;
  border-radius: 10px;
  border: 1px solid var(--border);
  cursor: pointer;
  font-size: 11px;
  max-width: 100%;
}
#data-tool-panel .plotted-chips .chip .swatch {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex: 0 0 8px;
}
#data-tool-panel .plotted-chips .chip.active {
  outline: 1px solid var(--amber);
  background: #345c80;
  color: #fff;
}
#data-tool-panel .plotted-chips .chip-remove {
  padding: 0 4px;
  line-height: 1;
  font-size: 12px;
}
#data-tool-panel .plot-hint {
  color: var(--muted);
  font-size: 11px;
  margin: 4px 0 2px;
}
#data-tool-panel .item:hover { background: var(--card-alt); }
#data-tool-panel .item.active {
  background: #345c80;
  color: #fff;
  outline: 1px solid var(--amber);
}
#data-tool-panel .item.active .muted { color: #d5e4f2; }
#data-tool-panel .item.marked { box-shadow: inset 3px 0 0 var(--amber); }
#data-tool-panel .field-error {
  color: #ffd4d4;
  font-size: 11px;
  width: 100%;
}
#data-tool-panel .change { cursor: default; background: var(--card-alt); margin-bottom: 4px; }
#data-tool-panel textarea.snippet {
  width: 100%;
  min-height: 120px;
  box-sizing: border-box;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  white-space: pre;
}
#data-tool-panel .log {
  max-height: 90px;
  overflow: auto;
  font-size: 11px;
  color: var(--label);
  white-space: pre-wrap;
}
#data-tool-panel .error {
  color: var(--red);
  font-size: 12px;
  white-space: pre-wrap;
}
#data-tool-error {
  display: none;
  position: sticky;
  top: 0;
  z-index: 3;
  background: #4a1f24;
  border: 1px solid var(--red);
  color: #ffd4d4;
  border-radius: 6px;
  padding: 6px 8px;
  margin: 0 0 8px;
  font-size: 12px;
}
#data-tool-error.open { display: flex; gap: 8px; align-items: flex-start; }
#data-tool-error .grow { flex: 1; white-space: pre-wrap; }
#data-tool-panel .copied { color: var(--green); }
#data-tool-panel input[type="number"] {
  width: 5.4rem;
  box-sizing: border-box;
}
#data-tool-modal {
  position: fixed;
  inset: 0;
  background: rgba(8, 10, 12, 0.72);
  display: none;
  align-items: center;
  justify-content: center;
  z-index: 20;
}
#data-tool-modal.open { display: flex; }
#data-tool-modal .sheet {
  width: min(860px, 92vw);
  max-height: 86vh;
  overflow: auto;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 16px;
}
#data-tool-modal pre {
  background: var(--pill);
  padding: 8px;
  overflow: auto;
  font-size: 12px;
  white-space: pre-wrap;
  word-break: break-word;
}
#data-tool-panel table.data-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
#data-tool-panel table.data-table th,
#data-tool-panel table.data-table td {
  text-align: left;
  padding: 3px 4px;
  border-bottom: 1px solid var(--border);
  cursor: pointer;
}
#data-tool-panel table.data-table tr.active { background: var(--card-alt); }
#data-tool-panel select { width: 100%; }
#data-tool-modal .del { color: #ff8d8d; }
#data-tool-modal .add { color: #8ee0a8; }
`;

export function el(tag: string, attrs: any = {}, children: any[] = []): any {
    const node = G.document.createElement(tag);
    const keys = Object.keys(attrs);
    for (let i = 0; i < keys.length; i++) {
        const key = keys[i];
        if (key === "className") {
            node.className = attrs[key];
        } else if (key === "text") {
            node.textContent = attrs[key];
        } else if (key.slice(0, 2) === "on") {
            node.addEventListener(key.slice(2).toLowerCase(), attrs[key]);
        } else if (attrs[key] !== undefined && attrs[key] !== null) {
            node.setAttribute(key, attrs[key]);
        }
    }
    for (let i = 0; i < children.length; i++) {
        if (children[i] == null) {
            continue;
        }
        node.appendChild(typeof children[i] === "string" ? G.document.createTextNode(children[i]) : children[i]);
    }
    return node;
}

// pygame.Rect.collidepoint is missing on the canvas shim. These tools
// hit-test with the rect edges the shim does provide.
export function point_in_rect(rect: any, pos: any): boolean {
    if (rect == null || pos == null) {
        return false;
    }
    const x = Number(pos[0]);
    const y = Number(pos[1]);
    const left = Number(rect.left != null ? rect.left : rect.x);
    const top = Number(rect.top != null ? rect.top : rect.y);
    const width = Number(rect.width != null ? rect.width : rect.w);
    const height = Number(rect.height != null ? rect.height : rect.h);
    const right = rect.right != null ? Number(rect.right) : left + width;
    const bottom = rect.bottom != null ? Number(rect.bottom) : top + height;
    return x >= left && x < right && y >= top && y < bottom;
}

export function url_object_name(): string | null {
    if (!G.location) {
        return null;
    }
    const value = new URLSearchParams(G.location.search).get("object");
    if (value === null || value === "") {
        return null;
    }
    return value;
}

export function sync_tool_url(tool_name: string, object_name: string | null): void {
    if (!G.history || !G.location) {
        return;
    }
    const url = new URL(G.location.href);
    url.searchParams.set("tool", tool_name);
    if (object_name) {
        url.searchParams.set("object", object_name);
    } else {
        url.searchParams.delete("object");
    }
    G.history.replaceState(null, "", url.pathname + url.search);
}

export function is_browser(): boolean {
    return typeof G.document !== "undefined";
}

export function copy_text(text: string, button: any, on_fail?: (message: string) => void): void {
    const done = () => {
        if (!button) {
            return;
        }
        const old = button.textContent;
        button.textContent = "Copied!";
        button.classList.add("copied");
        G.setTimeout(() => {
            button.textContent = old;
            button.classList.remove("copied");
        }, 1200);
    };
    if (G.navigator && G.navigator.clipboard && G.navigator.clipboard.writeText) {
        G.navigator.clipboard.writeText(text).then(done).catch(() => {
            fallback_copy(text, on_fail);
            done();
        });
        return;
    }
    fallback_copy(text, on_fail);
    done();
}

function fallback_copy(text: string, on_fail?: (message: string) => void): void {
    const area = G.document.createElement("textarea");
    area.value = text;
    G.document.body.appendChild(area);
    area.select();
    try {
        G.document.execCommand("copy");
    } catch (_err) {
        if (on_fail) {
            on_fail("copy failed; select the text and copy manually");
        }
    }
    G.document.body.removeChild(area);
}

export function read_served_text(rel: string): string | null {
    try {
        if (fs.existsSync(rel)) {
            return fs.readFileSync(rel, "utf8");
        }
        if (fs.existsSync("/" + rel)) {
            return fs.readFileSync("/" + rel, "utf8");
        }
    } catch (_err) {
        return null;
    }
    return null;
}

async function read_handle_text(root: any, rel: string): Promise<string | null> {
    const parts = rel.replace(/^\/+/, "").split("/");
    let dir = root;
    try {
        if (root.name === "code" && parts[0] === "code") {
            parts.shift();
        }
        for (let i = 0; i < parts.length - 1; i++) {
            dir = await dir.getDirectoryHandle(parts[i]);
        }
        const file = await dir.getFileHandle(parts[parts.length - 1]);
        const blob = await file.getFile();
        return await blob.text();
    } catch (_err) {
        return null;
    }
}

async function write_handle_text(root: any, rel: string, text: string): Promise<void> {
    const parts = rel.replace(/^\/+/, "").split("/");
    let dir = root;
    if (root.name === "code" && parts[0] === "code") {
        parts.shift();
    }
    for (let i = 0; i < parts.length - 1; i++) {
        dir = await dir.getDirectoryHandle(parts[i]);
    }
    const file = await dir.getFileHandle(parts[parts.length - 1], { create: false });
    const writable = await file.createWritable();
    await writable.write(text);
    await writable.close();
}

export function ensure_studio_shell(title: string): { host: any; panel: any } {
    G.document.body.classList.add("data-tool-studio");
    if (!G.document.getElementById("data-tool-style")) {
        const style = G.document.createElement("style");
        style.id = "data-tool-style";
        style.textContent = STUDIO_STYLE;
        G.document.head.appendChild(style);
    }
    const host = G.document.getElementById("twe") || G.document.body;
    let panel = G.document.getElementById("data-tool-panel");
    if (!panel) {
        panel = G.document.createElement("aside");
        panel.id = "data-tool-panel";
        host.appendChild(panel);
    }
    panel.innerHTML = "";
    panel.appendChild(el("h1", { text: title }));
    return { host: host, panel: panel };
}

export function mount_error_banner(panel: any, tool: any, refresh: () => void): any {
    const banner = el("div", { id: "data-tool-error" });
    const text = el("div", { className: "grow", text: "" });
    banner.appendChild(text);
    banner.appendChild(el("button", {
        text: "Dismiss",
        onClick: () => {
            tool.clear_tool_error();
            refresh();
        },
    }));
    panel.insertBefore(banner, panel.firstChild);
    return { banner: banner, text: text };
}

export function render_error_banner(ui: any, tool: any): void {
    if (!ui.error_banner) {
        return;
    }
    if (tool.last_error) {
        ui.error_banner.classList.add("open");
        ui.error_text.textContent = tool.last_error;
    } else {
        ui.error_banner.classList.remove("open");
        ui.error_text.textContent = "";
    }
}

export function resize_studio_canvas(tool: any, host: any): void {
    const canvas = host.querySelector("canvas");
    const panel_el = G.document.getElementById("data-tool-panel");
    const width = Math.max(320, G.innerWidth - (panel_el ? panel_el.offsetWidth : 380));
    const height = Math.max(240, G.innerHeight);
    tool.resize_screen(width, height);
    if (canvas) {
        canvas.style.width = width + "px";
        canvas.style.height = height + "px";
    }
    const main = G.document.getElementById("data-tool-main");
    if (main) {
        main.style.width = width + "px";
    }
}

export function ensure_main_table(): any {
    const host = G.document.getElementById("twe") || G.document.body;
    let main = G.document.getElementById("data-tool-main");
    if (!main) {
        main = G.document.createElement("div");
        main.id = "data-tool-main";
        const panel = G.document.getElementById("data-tool-panel");
        if (panel) {
            host.insertBefore(main, panel);
        } else {
            host.appendChild(main);
        }
    }
    return main;
}

export function set_table_mode(on: boolean): void {
    G.document.body.classList.toggle("table-mode", !!on);
}

export function scroll_row_into_view(container: any, item: any): void {
    if (!container || !item) {
        return;
    }
    const box = container.getBoundingClientRect();
    const row = item.getBoundingClientRect();
    if (row.top < box.top) {
        container.scrollTop -= box.top - row.top;
    } else if (row.bottom > box.bottom) {
        container.scrollTop += row.bottom - box.bottom;
    }
}

export function redraw_tool(tool: any): void {
    if (tool && typeof tool.mark_dirty === "function") {
        tool.mark_dirty();
    }
    if (tool && typeof tool.render === "function") {
        tool.render();
    }
}

export function notice_problem(tool: any, message: string): void {
    tool.last_error = message;
    if (typeof tool.log_activity === "function") {
        tool.log_activity(message, "warn");
    }
    if (typeof tool.mark_dirty === "function") {
        tool.mark_dirty();
    }
}

export function show_save_modal(modal: any, body: any, patch: GameDataPatch): void {
    body.innerHTML = "";
    body.appendChild(el("h2", { text: "Confirm save" }));
    if (patch.warnings.length) {
        body.appendChild(el("div", { className: "muted", text: patch.warnings.join("; ") }));
    }
    body.appendChild(el("h3", { text: patch.file_path }));
    const pre = el("pre");
    let pending_del = "";
    for (let h = 0; h < patch.hunks.length; h++) {
        const line = patch.hunks[h];
        if (line.kind === "del") {
            pending_del = line.text;
            continue;
        }
        if (line.kind === "add" && pending_del) {
            const fields = changed_field_summary(pending_del, line.text);
            if (fields.length) {
                for (let i = 0; i < fields.length; i++) {
                    pre.appendChild(el("div", { className: "add", text: fields[i] }));
                }
            } else {
                pre.appendChild(el("div", { className: "del", text: "- " + pending_del.trim() }));
                pre.appendChild(el("div", { className: "add", text: "+ " + line.text.trim() }));
            }
            pending_del = "";
            continue;
        }
        if (pending_del) {
            pre.appendChild(el("div", { className: "del", text: "- " + pending_del.trim() }));
            pending_del = "";
        }
        if (line.kind === "equal") {
            continue;
        }
        const prefix = line.kind === "del" ? "- " : "+ ";
        pre.appendChild(el("div", {
            className: line.kind === "del" ? "del" : "add",
            text: prefix + line.text.trim(),
        }));
    }
    if (pending_del) {
        pre.appendChild(el("div", { className: "del", text: "- " + pending_del.trim() }));
    }
    body.appendChild(pre);
    modal.classList.add("open");
}

export async function connect_repo_folder(state: any, log: (message: string, kind?: string) => void): Promise<void> {
    if (!file_system_access_supported(G)) {
        log("this browser has no File System Access API; Copy still works", "warn");
        return;
    }
    try {
        state.repo = await G.showDirectoryPicker({ mode: "readwrite" });
        state.file_cache = {};
        log("connected folder " + state.repo.name);
    } catch (_err) {
        log("folder connect cancelled", "warn");
    }
}

export async function read_repo_game_data(state: any): Promise<string | null> {
    if (!state.repo) {
        return null;
    }
    return await read_handle_text(state.repo, GAME_DATA_PATH);
}

export async function source_for_game_data(state: any): Promise<string | null> {
    // Saves must re-read the connected folder. The site-served copy is
    // never a write source.
    return await read_repo_game_data(state);
}

export async function write_game_data(state: any, text: string): Promise<void> {
    await write_handle_text(state.repo, GAME_DATA_PATH, text);
}

export function baseline_conflicts(source: string, table: string, updates: any[], fields: string[]): string[] {
    const conflicts = [];
    for (let i = 0; i < updates.length; i++) {
        const update = updates[i];
        const found = find_table_row(source, table, update.original_name);
        if (found === null) {
            conflicts.push(update.original_name + " is missing on disk");
            continue;
        }
        if (update.baseline && disk_fields_match(found.row, update.baseline, fields) === false) {
            conflicts.push(update.original_name + " on disk no longer matches the loaded row");
        }
    }
    return conflicts;
}

export function build_patch_from_rows(
    source: string,
    table: string,
    updates: any[],
): GameDataPatch {
    const fields = table === "squad_data" ? SQUAD_FIELDS : PROJECTILE_FIELDS;
    return apply_row_updates(source, table, updates, fields);
}

export { file_system_access_supported, GAME_DATA_PATH };
