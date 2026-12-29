/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Browser studio for projectile_data. HTML search, filters, list,
 * inspector, pending-change undo, copy, and optional File System Access
 * saves. The canvas keeps the penetration chart and hover readout.
 */

import { PROJECTILE_FIELDS } from "./game_data_patcher.js";
import { ProjectileReview, RANGE_COLUMNS, format_diameter } from "./projectile_data_tool.js";
import {
    build_patch_from_rows,
    connect_repo_folder,
    copy_text,
    el,
    ensure_studio_shell,
    file_system_access_supported,
    resize_studio_canvas,
    show_save_modal,
    source_for_game_data,
    sync_tool_url,
    write_game_data,
} from "./data_tool_studio.js";

const G: any = globalThis;

export function mount_projectile_studio(tool: ProjectileReview): void {
    if (!G.document) {
        return;
    }
    const shell = ensure_studio_shell("PROJECTILE TOOL STUDIO");
    const panel = shell.panel;
    const host = shell.host;
    const state: any = {
        repo: null,
        file_cache: {},
        pending_patch: null,
        last_refresh: "",
    };
    const ui: any = {};

    function refresh(force: boolean = false): void {
        try {
            const stamp = [
                tool.filter_text,
                tool.filter_use,
                tool.filter_size,
                tool.mode,
                String(tool.armor_guides),
                tool.focus_name,
                tool.plotted.join(","),
                String(tool.pending_changes().length),
                tool.status,
                tool.last_error,
                String(tool.hover_distance),
            ].join("|");
            if (!force && stamp === state.last_refresh) {
                render_log();
                return;
            }
            state.last_refresh = stamp;
            render_filters();
            render_list();
            const active = G.document.activeElement;
            const typing = !!(active && ui.inspector.contains(active) && /^(input|textarea|select)$/i.test(active.tagName || ""));
            if (!typing) {
                render_inspector();
            }
            render_pending();
            render_output();
            render_log();
            if (tool.focus_name) {
                sync_tool_url("projectile_data_tool", tool.focus_name);
            }
        } catch (err) {
            tool.report_error(err);
            render_log();
        }
    }

    function set_active(map: any, value: string): void {
        const keys = Object.keys(map);
        for (let i = 0; i < keys.length; i++) {
            map[keys[i]].classList.toggle("active", keys[i] === value);
        }
    }

    function render_filters(): void {
        if (G.document.activeElement !== ui.search) {
            ui.search.value = tool.filter_text;
        }
        set_active(ui.use_buttons, tool.filter_use);
        set_active(ui.size_buttons, tool.filter_size);
        set_active(ui.mode_buttons, tool.mode);
        ui.armor_btn.classList.toggle("active", tool.armor_guides);
        ui.armor_btn.textContent = tool.armor_guides ? "Armor lines on" : "Armor lines off";
        ui.count.textContent = String(tool.filtered_rows().length) + " of " + String(tool.rows.length) + " shown"
            + (tool.plotted.length ? " · " + String(tool.plotted.length) + " plotted" : "");
    }

    function render_list(): void {
        ui.list.innerHTML = "";
        const rows = tool.filtered_rows();
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const item = el("div", {
                className: "item"
                    + (row["name"] === tool.focus_name ? " active" : "")
                    + (tool.plotted.indexOf(row["name"]) !== -1 ? " marked" : ""),
            });
            item.appendChild(el("span", { text: row["name"] }));
            item.appendChild(el("span", {
                className: "muted",
                text: format_diameter(row["diameter_value"]) + " mm · " + row["use"],
            }));
            item.addEventListener("click", (ev: any) => {
                if (ev.shiftKey || ev.ctrlKey || ev.metaKey) {
                    tool.plot_toggle(row["name"]);
                } else {
                    tool.plot_only(row["name"]);
                }
                refresh(true);
            });
            ui.list.appendChild(item);
            if (row["name"] === tool.focus_name) {
                const list_top = ui.list.getBoundingClientRect().top;
                const item_top = item.getBoundingClientRect().top;
                ui.list.scrollTop += item_top - list_top - 8;
            }
        }
        if (!rows.length) {
            ui.list.appendChild(el("div", { className: "muted", text: "no rounds match" }));
        }
    }

    function field_input(row: any, field: string): any {
        const stringy = field === "name" || field === "projectile_material" || field === "case_material"
            || field === "contact_effect" || field === "use" || field === "notes";
        const input = el("input", {
            type: stringy ? "text" : "number",
            value: String(row[field] == null ? "" : row[field]),
        });
        if (field === "notes" || field === "name") {
            input.style.width = "100%";
        }
        input.addEventListener("change", () => {
            tool.set_field(row["name"], field, input.value);
            refresh(true);
        });
        return input;
    }

    function render_inspector(): void {
        ui.inspector.innerHTML = "";
        const row = tool.focus_name ? tool.by_name[tool.focus_name] : null;
        if (!row) {
            ui.inspector.appendChild(el("div", { className: "muted", text: "nothing selected" }));
            return;
        }
        ui.inspector.appendChild(el("div", { text: row["name"] }));
        const simple = ["name", "diameter", "use", "projectile_material", "case_material", "grain_weight", "velocity", "contact_effect", "notes"];
        for (let i = 0; i < simple.length; i++) {
            ui.inspector.appendChild(el("div", { className: "row" }, [
                el("label", { text: simple[i] }),
                field_input(row, simple[i]),
            ]));
        }
        const pens = el("div", { className: "row" });
        for (let i = 0; i < RANGE_COLUMNS.length; i++) {
            const key = String(RANGE_COLUMNS[i]);
            pens.appendChild(el("label", { text: key }));
            pens.appendChild(field_input(row, key));
        }
        ui.inspector.appendChild(pens);
        const extra = ["shrapnel_count", "explosion_radius", "he_filler_grams", "fragment_range"];
        for (let i = 0; i < extra.length; i++) {
            ui.inspector.appendChild(el("div", { className: "row" }, [
                el("label", { text: extra[i] }),
                field_input(row, extra[i]),
            ]));
        }
        if (tool.hover_distance !== null && tool.hover_distance !== undefined) {
            const value = row["pen"][RANGE_COLUMNS.indexOf(tool.hover_distance)];
            ui.inspector.appendChild(el("div", {
                className: "muted",
                text: "hover " + String(tool.hover_distance) + " units · " + String(value) + " mm",
            }));
        }
        ui.inspector.appendChild(el("button", {
            text: tool.plotted.indexOf(row["name"]) !== -1 ? "Remove from plot" : "Add to plot",
            className: tool.plotted.indexOf(row["name"]) !== -1 ? "active" : "",
            onClick: () => {
                tool.plot_toggle(row["name"]);
                refresh(true);
            },
        }));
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

    function render_output(): void {
        if (G.document.activeElement !== ui.snippet) {
            ui.snippet.value = tool.current_snippet();
        }
    }

    function render_log(): void {
        ui.log.textContent = tool.activity_log.slice(-12).join("\n");
        ui.status.textContent = tool.status || (tool.focus_name || "projectile data");
        ui.error.textContent = tool.last_error || "";
        ui.error.style.display = tool.last_error ? "block" : "none";
    }

    async function prepare_save(): Promise<void> {
        const updates = tool.row_updates();
        if (!updates.length) {
            tool.log_activity("nothing to save");
            refresh(true);
            return;
        }
        if (!state.repo) {
            tool.log_activity("connect the repo folder before saving", "warn");
            refresh(true);
            return;
        }
        const source = await source_for_game_data(state);
        if (source == null) {
            tool.log_activity("could not read code/data/game_data.ts", "warn");
            refresh(true);
            return;
        }
        const patch = build_patch_from_rows(source, "projectile_data", updates);
        state.pending_patch = patch;
        show_save_modal(ui.modal, ui.modal_body, patch);
    }

    async function confirm_save(): Promise<void> {
        const patch = state.pending_patch;
        if (!patch) {
            return;
        }
        try {
            await write_game_data(state, patch.new_text);
            tool.commit_saved();
            tool.log_activity("saved projectile_data rows to game_data.ts");
            ui.modal.classList.remove("open");
            state.pending_patch = null;
        } catch (err) {
            tool.report_error(err);
        }
        refresh(true);
    }

    function add_filter_buttons(parent: any, values: string[], apply: (value: string) => void): any {
        const map: any = {};
        for (let i = 0; i < values.length; i++) {
            const value = values[i];
            const btn = el("button", { text: value });
            btn.addEventListener("click", () => {
                apply(value);
                tool.scroll = 0;
                refresh(true);
            });
            map[value] = btn;
            parent.appendChild(btn);
        }
        return map;
    }

    function build(): void {
        ui.status = el("div", { className: "muted", text: "loading" });
        panel.appendChild(ui.status);
        ui.count = el("div", { className: "muted" });
        panel.appendChild(ui.count);
        ui.error = el("div", { className: "card error" });
        ui.error.style.display = "none";
        panel.appendChild(ui.error);

        panel.appendChild(el("h2", { text: "Rounds" }));
        const picker = el("div", { className: "card" });
        ui.search = el("input", { className: "grow", type: "search", placeholder: "Search rounds" });
        ui.search.style.width = "100%";
        ui.search.addEventListener("input", () => {
            tool.filter_text = ui.search.value;
            tool.scroll = 0;
            refresh(true);
        });
        picker.appendChild(ui.search);
        const uses = el("div", { className: "row filters" });
        ui.use_buttons = add_filter_buttons(uses, ["all", "ap", "at", "both"], (value) => {
            tool.filter_use = value;
        });
        picker.appendChild(uses);
        const sizes = el("div", { className: "row filters" });
        ui.size_buttons = add_filter_buttons(sizes, ["all", "small", "cannon"], (value) => {
            tool.filter_size = value;
        });
        picker.appendChild(sizes);
        const modes = el("div", { className: "row filters" });
        ui.mode_buttons = add_filter_buttons(modes, ["curves", "table"], (value) => {
            tool.mode = value;
            tool.hover_distance = null;
        });
        ui.armor_btn = el("button", {
            text: "Armor lines on",
            onClick: () => {
                tool.armor_guides = !tool.armor_guides;
                refresh(true);
            },
        });
        modes.appendChild(ui.armor_btn);
        modes.appendChild(el("button", {
            text: "Plot shown",
            onClick: () => {
                tool.plot_visible();
                refresh(true);
            },
        }));
        picker.appendChild(modes);
        ui.list = el("div", { className: "list" });
        picker.appendChild(ui.list);
        panel.appendChild(picker);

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

        panel.appendChild(el("h2", { text: "Row output" }));
        const out = el("div", { className: "card" });
        ui.snippet = el("textarea", { className: "snippet", readonly: "readonly" });
        out.appendChild(ui.snippet);
        const copy_row = el("button", { text: "Copy", className: "primary" });
        copy_row.addEventListener("click", () => copy_text(ui.snippet.value, copy_row, (message) => tool.log_activity(message, "warn")));
        out.appendChild(copy_row);
        panel.appendChild(out);

        panel.appendChild(el("h2", { text: "Files" }));
        const files = el("div", { className: "card row" });
        const connect = el("button", {
            text: "Connect Repo Folder",
            onClick: () => {
                connect_repo_folder(state, (message, kind) => tool.log_activity(message, kind)).then(() => refresh(true));
            },
        });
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
        const copy_log = el("button", { text: "Copy log" });
        copy_log.addEventListener("click", () => copy_text(tool.activity_log.join("\n"), copy_log, (message) => tool.log_activity(message, "warn")));
        panel.appendChild(copy_log);

        ui.modal = el("div", { id: "data-tool-modal" });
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
    resize_studio_canvas(tool, host);
    tool.studio_host = { refresh: () => refresh(false) };
    tool.log_activity("projectile studio ready");
    refresh(true);
    G.addEventListener("resize", () => resize_studio_canvas(tool, host));
    void PROJECTILE_FIELDS;
}
