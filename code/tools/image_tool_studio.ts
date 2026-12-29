/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Browser studio chrome for the image tool. The left canvas keeps TWE's
 * rotozoom / pivot math. This module builds the right-hand HTML panel,
 * pending-change undo, copy buttons, and File System Access saves.
 */

import fs from "node:fs";

import {
    FilePatch,
    PartState,
    apply_edits_to_files,
    collect_pending_changes,
    diff_hunks,
    edits_from_pending,
    file_system_access_supported,
    generate_snippet,
    resolve_object_file,
    ts_number,
    ts_pair,
    unmapped_change_ids,
    vehicle_overrides_part_offset,
} from "./image_tool_patcher.js";

const G: any = globalThis;

const STYLE = `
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
html, body.image-tool-studio {
  margin: 0;
  height: 100%;
  background: var(--bg);
  color: var(--text);
  font-family: "Segoe UI", sans-serif;
  overflow: hidden;
}
body.image-tool-studio #twe {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  overflow: hidden;
}
body.image-tool-studio canvas {
  margin: 0;
  flex: 1 1 auto;
  min-width: 0;
  min-height: 0;
  width: auto !important;
  height: 100% !important;
  background: #2a2e32;
}
#image-tool-panel {
  flex: 0 0 380px;
  width: 380px;
  min-width: 300px;
  max-width: 42vw;
  height: 100%;
  max-height: 100%;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--header);
  border-left: 1px solid var(--border);
  box-sizing: border-box;
  padding: 8px 10px 16px;
}
#image-tool-panel h1 {
  font-size: 15px;
  margin: 0 0 6px;
  letter-spacing: 0.04em;
}
#image-tool-panel h2 {
  font-size: 12px;
  margin: 10px 0 4px;
  color: var(--label);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}
#image-tool-panel .card {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 6px;
  margin-bottom: 6px;
}
#image-tool-panel label { color: var(--label); font-size: 12px; }
#image-tool-panel input, #image-tool-panel select, #image-tool-panel button, #image-tool-panel textarea {
  font: inherit;
  color: var(--text);
  background: var(--pill);
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 4px 6px;
}
#image-tool-panel button { cursor: pointer; }
#image-tool-panel button:hover { border-color: var(--amber); }
#image-tool-panel button.primary { background: var(--tab); }
#image-tool-panel button:disabled { opacity: 0.45; cursor: not-allowed; }
#image-tool-panel .row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
#image-tool-panel .grow { flex: 1; min-width: 0; }
#image-tool-panel .muted { color: var(--muted); font-size: 12px; }
#image-tool-panel .parts { max-height: 108px; overflow: auto; }
#image-tool-panel select.vehicle-list {
  width: 100%;
  max-height: 7.2rem;
  overflow: auto;
}
#image-tool-panel .part, #image-tool-panel .change {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  padding: 4px 6px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
}
#image-tool-panel .part:hover { background: var(--card-alt); }
#image-tool-panel .part.active {
  background: #345c80;
  color: #fff;
  outline: 1px solid var(--amber);
}
#image-tool-panel .change { cursor: default; background: var(--card-alt); margin-bottom: 4px; }
#image-tool-panel textarea.snippet {
  width: 100%;
  min-height: 110px;
  box-sizing: border-box;
  font-family: ui-monospace, monospace;
  font-size: 11px;
  white-space: pre;
}
#image-tool-panel .log {
  max-height: 90px;
  overflow: auto;
  font-size: 11px;
  color: var(--label);
  white-space: pre-wrap;
}
#image-tool-panel .filters button.active,
#image-tool-panel .view-row button.active {
  background: var(--tab);
  border-color: var(--amber);
  color: #fff;
}
#image-tool-panel .view-row button.off {
  opacity: 0.62;
}
#image-tool-panel .error { color: var(--red); }
#image-tool-error {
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
#image-tool-error.open { display: flex; gap: 8px; align-items: flex-start; }
#image-tool-error .grow { flex: 1; }
#image-tool-panel .picker-summary {
  display: flex;
  gap: 6px;
  align-items: center;
}
#image-tool-panel .picker-body.collapsed { display: none; }
#image-tool-panel .view-row button { padding: 3px 6px; font-size: 12px; }
#image-tool-panel input[type="number"] {
  width: 4.6rem;
  flex: 0 0 4.6rem;
  box-sizing: border-box;
}
#image-tool-panel .row { flex-wrap: nowrap; }
#image-tool-panel .filters.row, #image-tool-panel .view-row { flex-wrap: wrap; }
#image-tool-modal {
  position: fixed;
  inset: 0;
  background: rgba(8, 10, 12, 0.72);
  display: none;
  align-items: center;
  justify-content: center;
  z-index: 20;
}
#image-tool-modal.open { display: flex; }
#image-tool-modal .sheet {
  width: min(860px, 92vw);
  max-height: 86vh;
  overflow: auto;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 16px;
}
#image-tool-modal pre {
  background: var(--pill);
  padding: 8px;
  overflow: auto;
  font-size: 12px;
}
#image-tool-modal .del { color: #ff8d8d; }
#image-tool-modal .add { color: #8ee0a8; }
#image-tool-panel .copied { color: var(--green); }
`;

function el(tag: string, attrs: any = {}, children: any[] = []): any {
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

function list_known_files(): string[] {
    const listed = G.__TWE_FILES;
    if (Array.isArray(listed) && listed.length) {
        return listed.map((item: any) => String(item).replace(/\\/g, "/"));
    }
    return [];
}

function read_served_text(rel: string): string | null {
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
        if (root.name !== "code" && parts[0] === "code") {
            // repo root
        } else if (root.name === "code" && parts[0] === "code") {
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

export function mount_studio(tool: any): void {
    if (!G.document) {
        return;
    }
    G.document.body.classList.add("image-tool-studio");
    if (!G.document.getElementById("image-tool-style")) {
        const style = G.document.createElement("style");
        style.id = "image-tool-style";
        style.textContent = STYLE;
        G.document.head.appendChild(style);
    }

    const host = G.document.getElementById("twe") || G.document.body;
    let panel = G.document.getElementById("image-tool-panel");
    if (!panel) {
        panel = G.document.createElement("aside");
        panel.id = "image-tool-panel";
        host.appendChild(panel);
    }

    const state: any = {
        tool: tool,
        filter: "all",
        query: "",
        catalog: null,
        picker_open: false,
        parts_scroll: 0,
        last_selection: -1,
        repo: null,
        file_cache: {},
        copied_until: 0,
        last_refresh: "",
        pending_patches: null,
        skipped_ids: [],
        saved_sessions: {},
    };

    const ui: any = {};

    function catalog(): any[] {
        if (state.catalog === null) {
            state.catalog = tool.vehicle_catalog();
        }
        return state.catalog;
    }

    function filtered_catalog(): any[] {
        const rows = catalog();
        const query = state.query.toLowerCase();
        const out = [];
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (state.filter === "active" && row.wip) {
                continue;
            }
            if (state.filter === "wip" && !row.wip) {
                continue;
            }
            if (query && (row.identity + " " + row.name).toLowerCase().indexOf(query) === -1) {
                continue;
            }
            out.push(row);
        }
        return out;
    }

    function sync_url(identity: string): void {
        if (!G.history || !G.location) {
            return;
        }
        const url = new URL(G.location.href);
        url.searchParams.set("tool", "image_tool");
        url.searchParams.set("object", identity);
        G.history.replaceState(null, "", url.pathname + url.search);
    }

    function resize_canvas(): void {
        const canvas = host.querySelector("canvas");
        const panel_el = G.document.getElementById("image-tool-panel");
        const width = Math.max(320, G.innerWidth - (panel_el ? panel_el.offsetWidth : 420));
        const height = Math.max(240, G.innerHeight);
        tool.resize_screen(width, height);
        if (canvas) {
            canvas.style.width = width + "px";
            canvas.style.height = height + "px";
        }
    }

    async function source_for(rel: string): Promise<string | null> {
        if (state.file_cache[rel]) {
            return state.file_cache[rel];
        }
        if (state.repo) {
            const text = await read_handle_text(state.repo, rel);
            if (text != null) {
                state.file_cache[rel] = text;
                return text;
            }
        }
        const served = read_served_text(rel);
        if (served != null) {
            state.file_cache[rel] = served;
        }
        return served;
    }

    function resolve_file_sync(identity: string): string | null {
        const files = list_known_files();
        return resolve_object_file(identity, files, (path) => {
            if (state.file_cache[path]) {
                return state.file_cache[path];
            }
            return read_served_text(path);
        });
    }

    function file_for_part(part: PartState, field: string): string | null {
        if (part.kind === "turret" || part.kind === "rotor") {
            if (field === "position_offset") {
                const vehicle_file = resolve_file_sync(tool.object_type);
                if (vehicle_file) {
                    const text = state.file_cache[vehicle_file] || read_served_text(vehicle_file);
                    const part_index = part.part_index == null ? 0 : part.part_index;
                    const spawn_index = part.spawn_index == null ? 0 : part.spawn_index;
                    if (text && vehicle_overrides_part_offset(text, part.identity, part.kind, part_index, spawn_index)) {
                        return vehicle_file;
                    }
                    if (text) {
                        const parent = text.match(/spawn_object\([^)]*["']([^"']+)["']\s*,\s*false\)/);
                        if (parent) {
                            const parent_file = resolve_file_sync(parent[1]);
                            const parent_text = parent_file
                                ? (state.file_cache[parent_file] || read_served_text(parent_file))
                                : null;
                            if (parent_file && parent_text
                                && vehicle_overrides_part_offset(parent_text, part.identity, part.kind, part_index, spawn_index)) {
                                return parent_file;
                            }
                            // Camo wrappers inherit the base vehicle. Do not rewrite a shared turret file.
                            return null;
                        }
                    }
                }
            }
            return resolve_file_sync(part.identity);
        }
        if (part.kind === "smoke") {
            const turret_file = resolve_file_sync(part.identity);
            if (turret_file) {
                const text = state.file_cache[turret_file] || read_served_text(turret_file) || "";
                if (part.config_attr && text.indexOf(part.config_attr.split(".ai.")[0]) !== -1) {
                    if (text.indexOf("smoke_offset") !== -1) {
                        return turret_file;
                    }
                }
            }
            return turret_file;
        }
        return resolve_file_sync(tool.object_type);
    }

    function selected_part(): any {
        return tool.selected_object;
    }

    function copy_text(text: string, button: any): void {
        const done = () => {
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
                fallback_copy(text);
                done();
            });
            return;
        }
        fallback_copy(text);
        done();
    }

    function fallback_copy(text: string): void {
        const area = G.document.createElement("textarea");
        area.value = text;
        G.document.body.appendChild(area);
        area.select();
        try {
            G.document.execCommand("copy");
        } catch (_err) {
            tool.log_activity("copy failed; select the snippet and copy manually", "warn");
        }
        G.document.body.removeChild(area);
    }

    function render_picker(): void {
        ui.object_list.innerHTML = "";
        const rows = filtered_catalog();
        for (let i = 0; i < rows.length; i++) {
            const option = el("option", { value: rows[i].identity, text: rows[i].name + "  (" + rows[i].identity + ")" });
            if (rows[i].identity === tool.object_type) {
                option.selected = true;
            }
            ui.object_list.appendChild(option);
        }
        ui.object_search.value = state.query;
        if (ui.filter_buttons) {
            const names = Object.keys(ui.filter_buttons);
            for (let i = 0; i < names.length; i++) {
                ui.filter_buttons[names[i]].classList.toggle("active", names[i] === state.filter);
            }
        }
    }

    function scroll_part_into_list(row: any): void {
        const list = ui.parts;
        const list_box = list.getBoundingClientRect();
        const row_box = row.getBoundingClientRect();
        if (row_box.top < list_box.top) {
            list.scrollTop -= list_box.top - row_box.top;
        } else if (row_box.bottom > list_box.bottom) {
            list.scrollTop += row_box.bottom - list_box.bottom;
        }
    }

    function render_parts(): void {
        const keep_scroll = ui.parts.scrollTop;
        const selection_changed = state.last_selection !== tool.selection_index;
        ui.parts.innerHTML = "";
        let active_row = null;
        for (let i = 0; i < tool.image_objects.length; i++) {
            const obj = tool.image_objects[i];
            const row = el("div", {
                className: "part" + (obj === tool.selected_object ? " active" : ""),
                text: obj.kind + " · " + obj.label,
                onClick: () => {
                    tool.select_part(obj.part_id);
                    tool.clear_tool_error();
                    refresh(true);
                },
            });
            if (obj === tool.selected_object) {
                active_row = row;
            }
            ui.parts.appendChild(row);
        }
        ui.parts.scrollTop = keep_scroll;
        if (selection_changed && active_row) {
            scroll_part_into_list(active_row);
        }
        state.parts_scroll = ui.parts.scrollTop;
        state.last_selection = tool.selection_index;
    }

    function number_input(value: number, on_change: (n: number) => void): any {
        const input = el("input", { type: "number", step: "0.1", value: ts_number(value) });
        input.addEventListener("change", () => on_change(Number(input.value)));
        return input;
    }

    function render_inspector(): void {
        ui.inspector.innerHTML = "";
        const obj = selected_part();
        if (!obj) {
            ui.inspector.appendChild(el("div", { className: "muted", text: "nothing selected" }));
            return;
        }
        ui.inspector.appendChild(el("div", { text: obj.label }));
        const pair = obj.kind === "base"
            ? (obj.def_position_offset || [0, 0])
            : (obj.local_offset || obj.world_coords);
        const can_nudge = obj.kind !== "base" || obj.def_position_offset;
        const x_input = number_input(pair[0], (n) => {
            tool.set_selected_pair(obj.kind === "base" ? "position_offset" : "offset", n, Number(y_input.value));
            tool.clear_tool_error();
            refresh(true);
        });
        const y_input = number_input(pair[1], (n) => {
            tool.set_selected_pair(obj.kind === "base" ? "position_offset" : "offset", Number(x_input.value), n);
            tool.clear_tool_error();
            refresh(true);
        });
        if (can_nudge) {
            ui.inspector.appendChild(el("div", { className: "row" }, [
                el("label", { text: obj.kind === "crew" ? "seat X" : "X" }),
                x_input,
                el("label", { text: "Y" }),
                y_input,
            ]));
            const nudges = [0.1, 1, 5];
            const nudge_row = el("div", { className: "row" });
            for (let i = 0; i < nudges.length; i++) {
                const step = nudges[i];
                nudge_row.appendChild(el("button", {
                    text: "X−" + step,
                    onClick: () => { tool.nudge_selected_offset(-step, 0); tool.clear_tool_error(); refresh(true); },
                }));
                nudge_row.appendChild(el("button", {
                    text: "X+" + step,
                    onClick: () => { tool.nudge_selected_offset(step, 0); tool.clear_tool_error(); refresh(true); },
                }));
            }
            ui.inspector.appendChild(nudge_row);
            const nudge_row_y = el("div", { className: "row" });
            for (let i = 0; i < nudges.length; i++) {
                const step = nudges[i];
                nudge_row_y.appendChild(el("button", {
                    text: "Y−" + step,
                    onClick: () => { tool.nudge_selected_offset(0, -step); tool.clear_tool_error(); refresh(true); },
                }));
                nudge_row_y.appendChild(el("button", {
                    text: "Y+" + step,
                    onClick: () => { tool.nudge_selected_offset(0, step); tool.clear_tool_error(); refresh(true); },
                }));
            }
            ui.inspector.appendChild(nudge_row_y);
        } else if (obj.kind === "base") {
            ui.inspector.appendChild(el("div", {
                className: "muted",
                text: "hull sits at the origin. edit pivot and rotation below.",
            }));
        }

        if (obj.kind === "base" || obj.kind === "turret" || obj.kind === "rotor") {
            const px = number_input(obj.image_rotation_offset[0], (n) => {
                tool.set_selected_pivot_values(n, obj.image_rotation_offset[1]);
                refresh(true);
            });
            const py = number_input(obj.image_rotation_offset[1], (n) => {
                tool.set_selected_pivot_values(obj.image_rotation_offset[0], n);
                refresh(true);
            });
            ui.inspector.appendChild(el("div", { className: "row" }, [
                el("label", { text: "pivot X" }), px, el("label", { text: "Y" }), py,
            ]));
        }
        if (obj.kind === "crew" || obj.kind === "base" || obj.kind === "turret" || obj.kind === "rotor") {
            const rot = number_input(obj.rotation_angle, (n) => {
                tool.set_selected_rotation(n);
                refresh(true);
            });
            ui.inspector.appendChild(el("div", { className: "row" }, [el("label", { text: "rotation" }), rot]));
        }
        if (obj.kind === "bound_circle") {
            const radius = number_input(obj.bound_radius || 0, (n) => {
                tool.set_selected_radius(n);
                refresh(true);
            });
            ui.inspector.appendChild(el("div", { className: "row" }, [el("label", { text: "radius" }), radius]));
        }
        ui.inspector.appendChild(el("div", { className: "row" }, [
            el("button", { text: "Reset part", onClick: () => { tool.reset_selected_part(); refresh(true); } }),
            el("button", { text: "Reset all", onClick: () => { tool.undo_all(); refresh(true); } }),
        ]));
        const part_copy = el("button", { text: "Copy part" });
        part_copy.addEventListener("click", () => copy_text(tool.config_lines(obj).join("\n"), part_copy));
        ui.inspector.appendChild(part_copy);
    }

    function render_pending(): void {
        ui.pending.innerHTML = "";
        const changes = tool.pending_changes();
        ui.pending_count.textContent = changes.length ? String(changes.length) + " pending" : "no pending changes";
        ui.undo_all.disabled = changes.length === 0;
        for (let i = 0; i < changes.length; i++) {
            const change = changes[i];
            const undo = el("button", { text: "Undo" });
            undo.addEventListener("click", () => {
                tool.undo_change(change.id);
                refresh(true);
            });
            ui.pending.appendChild(el("div", { className: "change" }, [
                el("span", { text: change.summary }),
                undo,
            ]));
        }
    }

    function render_log(): void {
        ui.log.textContent = tool.activity_log.slice(-12).join("\n");
        if (ui.error_banner) {
            if (tool.last_error) {
                ui.error_banner.classList.add("open");
                ui.error_text.textContent = tool.last_error;
            } else {
                ui.error_banner.classList.remove("open");
                ui.error_text.textContent = "";
            }
        }
        if (tool.notice && tool.elapsed < tool.notice_until) {
            ui.status.classList.remove("error");
            ui.status.textContent = tool.notice;
        } else if (tool.pivot_set_mode) {
            ui.status.classList.remove("error");
            ui.status.textContent = "pivot set: click the rotation origin (rotation must be 0)";
        } else {
            ui.status.classList.remove("error");
            ui.status.textContent = tool.object_name + " · zoom " + ts_number(tool.scale);
        }
        if (ui.picker_current) {
            ui.picker_current.textContent = tool.object_name + "  (" + tool.object_type + ")";
        }
    }

    function sync_view_toggles(): void {
        if (!ui.view_toggles) {
            return;
        }
        const states = {
            Grid: tool.show_grid,
            Bounds: tool.show_bound_circles,
            Crew: tool.show_crew,
            Tracks: tool.show_tracks,
            Smoke: tool.show_smoke,
            Hitbox: tool.draw_collision,
        };
        const names = Object.keys(states);
        for (let i = 0; i < names.length; i++) {
            const name = names[i];
            const btn = ui.view_toggles[name];
            if (!btn) {
                continue;
            }
            const on = !!states[name];
            btn.classList.toggle("active", on);
            btn.classList.toggle("off", !on);
            btn.setAttribute("aria-pressed", on ? "true" : "false");
            btn.title = name + (on ? " on" : " off");
        }
    }

    function refresh(force: boolean = false): void {
        const snippet = tool.current_snippet();
        const stamp = snippet + "|" + String(tool.selection_index) + "|" + String(tool.pending_changes().length)
            + "|" + String(tool.scale) + "|" + String(tool.pivot_set_mode)
            + "|" + String(tool.show_grid) + String(tool.show_bound_circles) + String(tool.show_crew)
            + String(tool.show_tracks) + String(tool.show_smoke) + String(tool.draw_collision)
            + "|" + String(tool.last_error || "");
        if (!force && stamp === state.last_refresh) {
            render_log();
            return;
        }
        state.last_refresh = stamp;
        if (G.document.activeElement !== ui.snippet) {
            ui.snippet.value = snippet;
        }
        render_parts();
        const active = G.document.activeElement;
        const typing = !!(active && ui.inspector.contains(active) && /^(input|textarea|select)$/i.test(active.tagName || ""));
        if (!typing) {
            render_inspector();
        }
        render_pending();
        render_log();
        ui.pivot_btn.textContent = tool.pivot_set_mode ? "Pivot mode on" : "Set Pivot";
        ui.pivot_btn.classList.toggle("active", !!tool.pivot_set_mode);
        ui.spin_btn.textContent = tool.spin_playing ? "Stop spin" : "Spin preview";
        ui.spin_btn.classList.toggle("active", !!tool.spin_playing);
        sync_view_toggles();
    }

    async function connect_repo(): Promise<void> {
        if (!file_system_access_supported(G)) {
            tool.log_activity("this browser has no File System Access API; Copy still works", "warn");
            refresh(true);
            return;
        }
        try {
            state.repo = await G.showDirectoryPicker({ mode: "readwrite" });
            state.file_cache = {};
            tool.log_activity("connected folder " + state.repo.name);
        } catch (err) {
            tool.log_activity("folder connect cancelled", "warn");
        }
        refresh(true);
    }

    async function prepare_save(): Promise<void> {
        const changes = collect_pending_changes(tool.baseline, tool.part_states());
        if (!changes.length) {
            tool.log_activity("nothing to save");
            refresh(true);
            return;
        }
        if (!state.repo) {
            tool.log_activity("connect the repo folder before saving", "warn");
            refresh(true);
            return;
        }
        const parts = tool.part_states();
        const files_needed = new Set<string>();
        const edits = edits_from_pending(changes, parts, (part, field) => file_for_part(part, field));
        for (let i = 0; i < edits.length; i++) {
            files_needed.add(edits[i].file_path);
        }
        const sources: Record<string, string> = {};
        for (const rel of files_needed) {
            const text = await source_for(rel);
            if (text == null) {
                tool.log_activity("could not read " + rel, "warn");
                refresh(true);
                return;
            }
            sources[rel] = text;
        }
        const patches = apply_edits_to_files(sources, edits);
        const skipped = unmapped_change_ids(changes, parts, (part, field) => file_for_part(part, field));
        for (let i = 0; i < patches.length; i++) {
            for (let s = 0; s < patches[i].skipped_ids.length; s++) {
                skipped.push(patches[i].skipped_ids[s]);
            }
        }
        state.pending_patches = patches;
        state.skipped_ids = skipped;
        show_modal(patches, skipped, changes);
    }

    function show_modal(patches: FilePatch[], skipped: string[], changes: any[]): void {
        ui.modal_body.innerHTML = "";
        ui.modal_body.appendChild(el("h2", { text: "Confirm save" }));
        if (skipped.length) {
            ui.modal_body.appendChild(el("h3", { text: "Skipped — copy manually" }));
            for (let i = 0; i < changes.length; i++) {
                if (skipped.indexOf(changes[i].id) !== -1) {
                    ui.modal_body.appendChild(el("div", { className: "muted", text: changes[i].summary }));
                }
            }
        }
        for (let i = 0; i < patches.length; i++) {
            const patch = patches[i];
            ui.modal_body.appendChild(el("h3", { text: patch.file_path }));
            if (patch.warnings.length) {
                ui.modal_body.appendChild(el("div", { className: "muted", text: patch.warnings.join("; ") }));
            }
            const pre = el("pre");
            const hunks = diff_hunks(patch.diff, 2);
            for (let h = 0; h < hunks.length; h++) {
                const line = hunks[h];
                const prefix = line.kind === "del" ? "- " : line.kind === "add" ? "+ " : "  ";
                const span = el("div", {
                    className: line.kind === "del" ? "del" : line.kind === "add" ? "add" : "",
                    text: prefix + line.text,
                });
                pre.appendChild(span);
            }
            ui.modal_body.appendChild(pre);
        }
        ui.modal.classList.add("open");
    }

    async function confirm_save(): Promise<void> {
        const patches: FilePatch[] = state.pending_patches || [];
        const applied: string[] = [];
        try {
            for (let i = 0; i < patches.length; i++) {
                if (!patches[i].new_text || patches[i].new_text === patches[i].old_text) {
                    continue;
                }
                await write_handle_text(state.repo, patches[i].file_path, patches[i].new_text);
                state.file_cache[patches[i].file_path] = patches[i].new_text;
                for (let a = 0; a < patches[i].applied_ids.length; a++) {
                    applied.push(patches[i].applied_ids[a]);
                }
            }
            tool.commit_saved_changes(applied);
            state.saved_sessions[tool.object_type] = tool.baseline;
            const left = tool.pending_changes().length;
            tool.log_activity("saved " + String(applied.length) + " edit(s)"
                + (left ? "; " + String(left) + " skipped — copy manually" : ""));
            ui.modal.classList.remove("open");
            state.pending_patches = null;
        } catch (err) {
            tool.log_activity("save failed: " + String(err), "warn");
        }
        refresh(true);
    }

    function switch_object(identity: string): boolean {
        if (identity === tool.object_type) {
            return true;
        }
        if (tool.pending_changes().length) {
            const ok = G.confirm("This vehicle has unsaved pending changes. Switch anyway and discard them?");
            if (!ok) {
                render_picker();
                return false;
            }
        }
        if (!tool.load_object_def(identity)) {
            return false;
        }
        if (state.saved_sessions[identity]) {
            tool.apply_saved_states(state.saved_sessions[identity]);
            tool.log_activity("reapplied saved offsets for " + identity);
        }
        sync_url(identity);
        tool.fit_view();
        tool.log_activity("switched to " + identity);
        return true;
    }

    function set_picker_open(open: boolean): void {
        state.picker_open = open;
        if (ui.picker_body) {
            ui.picker_body.classList.toggle("collapsed", !open);
        }
        if (ui.picker_toggle) {
            ui.picker_toggle.textContent = open ? "Hide list" : "Change";
        }
    }

    function build(): void {
        panel.innerHTML = "";
        ui.error_banner = el("div", { id: "image-tool-error" });
        ui.error_text = el("div", { className: "grow", text: "" });
        ui.error_banner.appendChild(ui.error_text);
        ui.error_banner.appendChild(el("button", {
            text: "Dismiss",
            onClick: () => {
                tool.clear_tool_error();
                refresh(true);
            },
        }));
        panel.appendChild(ui.error_banner);
        panel.appendChild(el("h1", { text: "IMAGE TOOL STUDIO" }));
        ui.status = el("div", { className: "muted", text: "loading" });
        panel.appendChild(ui.status);

        panel.appendChild(el("h2", { text: "Vehicle / object" }));
        const picker_card = el("div", { className: "card" });
        const summary = el("div", { className: "picker-summary" });
        ui.picker_current = el("div", { className: "grow", text: tool.object_name || tool.object_type });
        ui.picker_toggle = el("button", {
            text: "Change",
            onClick: () => {
                set_picker_open(!state.picker_open);
            },
        });
        summary.appendChild(ui.picker_current);
        summary.appendChild(ui.picker_toggle);
        picker_card.appendChild(summary);
        ui.picker_body = el("div", { className: "picker-body collapsed" });
        ui.object_search = el("input", { className: "grow", type: "search", placeholder: "Search vehicles" });
        ui.object_search.addEventListener("input", () => {
            state.query = ui.object_search.value;
            render_picker();
        });
        ui.picker_body.appendChild(ui.object_search);
        const filters = el("div", { className: "row filters" });
        ui.filter_buttons = {};
        ["all", "active", "wip"].forEach((name) => {
            const btn = el("button", { text: name === "all" ? "All" : name === "active" ? "Active" : "WIP" });
            btn.addEventListener("click", () => {
                state.filter = name;
                render_picker();
                refresh(true);
            });
            ui.filter_buttons[name] = btn;
            filters.appendChild(btn);
        });
        ui.picker_body.appendChild(filters);
        ui.object_list = el("select", { size: "6", className: "grow vehicle-list" });
        ui.object_list.style.width = "100%";
        ui.object_list.addEventListener("change", () => {
            const identity = ui.object_list.value;
            if (!identity) {
                return;
            }
            switch_object(identity);
            set_picker_open(false);
            refresh(true);
        });
        ui.picker_body.appendChild(ui.object_list);
        picker_card.appendChild(ui.picker_body);
        panel.appendChild(picker_card);

        panel.appendChild(el("h2", { text: "View" }));
        const view = el("div", { className: "card row view-row" });
        view.appendChild(el("button", { text: "−", onClick: () => tool.zoom_out() }));
        view.appendChild(el("button", { text: "+", onClick: () => tool.zoom_in() }));
        view.appendChild(el("button", { text: "Fit", onClick: () => tool.fit_view() }));
        view.appendChild(el("button", { text: "Reset view", onClick: () => tool.reset_view() }));
        const toggles = [
            ["Grid", () => { tool.show_grid = !tool.show_grid; }],
            ["Bounds", () => { tool.show_bound_circles = !tool.show_bound_circles; }],
            ["Crew", () => { tool.show_crew = !tool.show_crew; }],
            ["Tracks", () => { tool.show_tracks = !tool.show_tracks; }],
            ["Smoke", () => { tool.show_smoke = !tool.show_smoke; }],
            ["Hitbox", () => { tool.draw_collision = !tool.draw_collision; }],
        ];
        ui.view_toggles = {};
        for (let i = 0; i < toggles.length; i++) {
            const name = String(toggles[i][0]);
            const toggle = toggles[i][1] as () => void;
            const btn = el("button", {
                text: name,
                onClick: () => {
                    toggle();
                    refresh(true);
                },
            });
            ui.view_toggles[name] = btn;
            view.appendChild(btn);
        }
        ui.pivot_btn = el("button", {
            text: "Set Pivot",
            onClick: () => {
                tool.pivot_set_mode = !tool.pivot_set_mode;
                tool.notify(tool.pivot_set_mode ? "pivot set on. click the rotation origin" : "pivot set off");
            },
        });
        view.appendChild(ui.pivot_btn);
        ui.spin_btn = el("button", {
            text: "Spin preview",
            onClick: () => {
                tool.spin_playing = !tool.spin_playing;
            },
        });
        view.appendChild(ui.spin_btn);
        ui.spin_slider = el("input", { type: "range", min: "0", max: "360", value: "0" });
        ui.spin_slider.addEventListener("input", () => {
            tool.spin_playing = false;
            tool.set_preview_spin(Number(ui.spin_slider.value));
        });
        view.appendChild(ui.spin_slider);
        panel.appendChild(view);

        panel.appendChild(el("h2", { text: "Parts" }));
        ui.parts = el("div", { className: "card parts" });
        panel.appendChild(ui.parts);

        panel.appendChild(el("h2", { text: "Inspector" }));
        ui.inspector = el("div", { className: "card" });
        panel.appendChild(ui.inspector);

        panel.appendChild(el("h2", { text: "Pending Changes" }));
        const pending_card = el("div", { className: "card" });
        ui.pending_count = el("div", { className: "muted", text: "no pending changes" });
        pending_card.appendChild(ui.pending_count);
        ui.pending = el("div");
        pending_card.appendChild(ui.pending);
        ui.undo_all = el("button", {
            text: "Undo All",
            onClick: () => {
                tool.undo_all();
                refresh(true);
            },
        });
        pending_card.appendChild(ui.undo_all);
        panel.appendChild(pending_card);

        panel.appendChild(el("h2", { text: "TypeScript output" }));
        const out = el("div", { className: "card" });
        ui.snippet = el("textarea", { className: "snippet", readonly: "readonly" });
        out.appendChild(ui.snippet);
        const copy_all = el("button", { text: "Copy", className: "primary" });
        copy_all.addEventListener("click", () => copy_text(ui.snippet.value, copy_all));
        out.appendChild(copy_all);
        panel.appendChild(out);

        panel.appendChild(el("h2", { text: "Files" }));
        const files = el("div", { className: "card row" });
        const connect = el("button", { text: "Connect Repo Folder", onClick: () => { connect_repo(); } });
        if (!file_system_access_supported(G)) {
            connect.disabled = true;
            connect.title = "File System Access API is not available in this browser. Copy still works.";
        }
        files.appendChild(connect);
        ui.save_btn = el("button", { text: "Save to Files...", className: "primary", onClick: () => { prepare_save(); } });
        if (!file_system_access_supported(G)) {
            ui.save_btn.disabled = true;
            ui.save_btn.title = "File System Access API is not available in this browser. Copy still works.";
        }
        files.appendChild(ui.save_btn);
        panel.appendChild(files);

        panel.appendChild(el("h2", { text: "Status" }));
        ui.log = el("div", { className: "card log" });
        panel.appendChild(ui.log);

        ui.modal = el("div", { id: "image-tool-modal" });
        const sheet = el("div", { className: "sheet" });
        ui.modal_body = el("div");
        sheet.appendChild(ui.modal_body);
        const actions = el("div", { className: "row" });
        actions.appendChild(el("button", { text: "Cancel", onClick: () => ui.modal.classList.remove("open") }));
        actions.appendChild(el("button", { text: "Confirm Save", className: "primary", onClick: () => { confirm_save(); } }));
        sheet.appendChild(actions);
        ui.modal.appendChild(sheet);
        G.document.body.appendChild(ui.modal);
    }

    build();
    const opened_with_object = !!(G.location && new URLSearchParams(G.location.search).get("object"));
    set_picker_open(!opened_with_object);
    render_picker();
    resize_canvas();
    tool.fit_view();
    tool.studio_host = { refresh: () => refresh(false) };
    refresh(true);
    G.addEventListener("resize", () => resize_canvas());
}

export { generate_snippet, ts_pair };
