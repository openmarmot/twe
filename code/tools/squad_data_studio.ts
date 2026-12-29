/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Browser studio for squad_data. HTML search, filters, list, inspector,
 * pending-change undo, copy, and optional File System Access saves.
 */

import { CATEGORY_ORDER, SquadReview } from "./squad_data_tool.js";
import { SQUAD_FIELDS } from "./game_data_patcher.js";
import {
    baseline_conflicts,
    build_patch_from_rows,
    connect_repo_folder,
    copy_text,
    el,
    ensure_main_table,
    ensure_studio_shell,
    file_system_access_supported,
    mount_error_banner,
    notice_problem,
    read_repo_game_data,
    redraw_tool,
    render_error_banner,
    resize_studio_canvas,
    scroll_row_into_view,
    set_table_mode,
    show_save_modal,
    sync_tool_url,
    write_game_data,
} from "./data_tool_studio.js";

const G: any = globalThis;

export function mount_squad_studio(tool: SquadReview): void {
    if (!G.document) {
        return;
    }
    const shell = ensure_studio_shell("SQUAD TOOL STUDIO");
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
                tool.filter_faction,
                tool.filter_category,
                tool.filter_year,
                tool.mode,
                tool.focus_name,
                tool.compared.join(","),
                String(tool.pending_changes().length),
                tool.status,
                tool.last_error,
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
            if (!typing || state.force_inspector) {
                state.force_inspector = false;
                render_inspector();
            }
            render_pending();
            render_output();
            render_table();
            render_log();
            if (tool.focus_name) {
                sync_tool_url("squad_data_tool", tool.focus_name);
            }
        } catch (err) {
            tool.report_error(err);
            render_log();
        }
    }

    function render_filters(): void {
        if (G.document.activeElement !== ui.search) {
            ui.search.value = tool.filter_text;
        }
        set_active(ui.faction_buttons, tool.filter_faction);
        set_active(ui.category_buttons, tool.filter_category);
        set_active(ui.year_buttons, tool.filter_year);
        set_active(ui.mode_buttons, tool.mode);
        if (ui.category_select && G.document.activeElement !== ui.category_select) {
            ui.category_select.value = tool.filter_category;
        }
        ui.count.textContent = String(tool.filtered_rows().length) + " of " + String(tool.rows.length) + " shown"
            + (tool.compared.length > 1 ? " · " + String(tool.compared.length) + " compared" : "");
        set_table_mode(tool.mode === "table");
    }

    function set_active(map: any, value: string): void {
        const keys = Object.keys(map);
        for (let i = 0; i < keys.length; i++) {
            map[keys[i]].classList.toggle("active", keys[i] === value);
        }
    }

    function render_list(): void {
        ui.list.innerHTML = "";
        ui.list.style.display = tool.mode === "table" ? "none" : "block";
        const rows = tool.filtered_rows();
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const item = el("div", {
                className: "item"
                    + (row["key"] === tool.focus_name ? " active" : "")
                    + (tool.compared.indexOf(row["key"]) !== -1 ? " marked" : ""),
            });
            item.appendChild(el("span", { text: row["name"] }));
            item.appendChild(el("span", { className: "muted", text: row["faction"] + " · " + row["cost"] }));
            item.addEventListener("click", (ev: any) => {
                if (ev.shiftKey || ev.ctrlKey || ev.metaKey) {
                    tool.show_toggle(row["key"]);
                } else {
                    tool.show_only(row["key"]);
                }
                redraw_tool(tool);
                refresh(true);
            });
            ui.list.appendChild(item);
            if (row["key"] === tool.focus_name) {
                scroll_row_into_view(ui.list, item);
            }
        }
        if (!rows.length) {
            ui.list.appendChild(el("div", { className: "muted", text: "no squads match" }));
        }
    }

    function field_input(row: any, field: string, kind: string): any {
        const input = el("input", {
            type: kind,
            value: String(row[field] == null ? "" : row[field]),
        });
        if (field === "members") {
            input.value = row["members_disk"] || row["members_text"] || "";
            input.style.width = "100%";
        }
        const apply = () => {
            const ok = tool.set_field(row["name"], field, input.value);
            if (!ok) {
                input.value = field === "members" ? (row["members_disk"] || "") : String(row[field] == null ? "" : row[field]);
            } else if (field === "name") {
                state.force_inspector = true;
            }
            redraw_tool(tool);
            refresh(true);
        };
        input.addEventListener("change", apply);
        input.addEventListener("paste", () => {
            G.setTimeout(apply, 0);
        });
        return input;
    }

    function field_select(row: any, field: string, values: string[]): any {
        const select = el("select");
        const options = values.slice();
        if (options.indexOf(row[field]) === -1 && row[field]) {
            options.push(row[field]);
        }
        for (let i = 0; i < options.length; i++) {
            const option = el("option", { value: options[i], text: options[i] });
            if (options[i] === row[field]) {
                option.selected = true;
            }
            select.appendChild(option);
        }
        select.addEventListener("change", () => {
            tool.set_field(row["name"], field, select.value);
            redraw_tool(tool);
            refresh(true);
        });
        return select;
    }

    function unique_values(key: string): string[] {
        const seen: any = {};
        const out = [];
        for (let i = 0; i < tool.rows.length; i++) {
            const value = tool.rows[i][key];
            if (value && !seen[value]) {
                seen[value] = true;
                out.push(value);
            }
        }
        return out.sort();
    }

    function render_table(): void {
        const main = ensure_main_table();
        main.innerHTML = "";
        if (tool.mode !== "table") {
            return;
        }
        const table = el("table", { className: "data-table" });
        const headers = [
            ["name", "name"],
            ["faction", "faction"],
            ["type", "type"],
            ["cost", "cost"],
            ["chance_1944", "1944"],
            ["chance_1945", "1945"],
            ["members_text", "members"],
        ];
        const head = el("tr");
        for (let i = 0; i < headers.length; i++) {
            const key = headers[i][0];
            const label = headers[i][1] + (tool.sort_column === key ? (tool.sort_reverse ? " ↓" : " ↑") : "");
            const th = el("th", { text: label });
            th.addEventListener("click", () => {
                tool.set_sort(key);
                redraw_tool(tool);
                refresh(true);
            });
            head.appendChild(th);
        }
        table.appendChild(el("thead")).appendChild(head);
        const body = el("tbody");
        const rows = tool.filtered_rows();
        let selected_row = null;
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const tr = el("tr", { className: row["key"] === tool.focus_name ? "active" : "" });
            tr.appendChild(el("td", { text: row["name"] }));
            tr.appendChild(el("td", { text: row["faction"] }));
            tr.appendChild(el("td", { text: row["type"] }));
            tr.appendChild(el("td", { text: String(row["cost"]) }));
            tr.appendChild(el("td", { text: String(row["chance_1944"]) }));
            tr.appendChild(el("td", { text: String(row["chance_1945"]) }));
            tr.appendChild(el("td", { text: row["members_text"] }));
            tr.addEventListener("click", (ev: any) => {
                if (ev.shiftKey || ev.ctrlKey || ev.metaKey) {
                    tool.show_toggle(row["key"]);
                } else {
                    tool.show_only(row["key"]);
                }
                redraw_tool(tool);
                refresh(true);
            });
            body.appendChild(tr);
            if (row["key"] === tool.focus_name) {
                selected_row = tr;
            }
        }
        table.appendChild(body);
        main.appendChild(table);
        if (selected_row) {
            scroll_row_into_view(main, selected_row);
        }
    }

    function render_inspector(): void {
        ui.inspector.innerHTML = "";
        const row = tool.focus_name ? tool.by_name[tool.focus_name] : null;
        if (!row) {
            ui.inspector.appendChild(el("div", { className: "muted", text: "nothing selected" }));
            return;
        }
        ui.inspector.appendChild(el("div", { className: "inspector-title", text: row["name"] }));
        ui.inspector.appendChild(el("div", { className: "row" }, [
            el("label", { text: "name" }),
            field_input(row, "name", "text"),
        ]));
        ui.inspector.appendChild(el("div", { className: "row" }, [
            el("label", { text: "faction" }),
            field_select(row, "faction", unique_values("faction")),
        ]));
        ui.inspector.appendChild(el("div", { className: "row" }, [
            el("label", { text: "type" }),
            field_select(row, "type", unique_values("type")),
        ]));
        const number_fields = ["cost", "chance_1944", "chance_1945"];
        for (let i = 0; i < number_fields.length; i++) {
            ui.inspector.appendChild(el("div", { className: "row" }, [
                el("label", { text: number_fields[i] }),
                field_input(row, number_fields[i], "number"),
            ]));
        }
        ui.inspector.appendChild(el("div", { className: "row" }, [
            el("label", { text: "members" }),
            field_input(row, "members", "text"),
        ]));
        ui.inspector.appendChild(el("div", {
            className: "muted",
            text: "budget " + (row["category"] || "other"),
        }));
        if (row["scenarios"] && row["scenarios"].length) {
            const bits = [];
            for (let i = 0; i < row["scenarios"].length; i++) {
                const use = row["scenarios"][i];
                bits.push(use["scenario"] + (use["year"] ? " " + use["year"] : "") + " x" + String(use["count"]));
            }
            ui.inspector.appendChild(el("div", { className: "muted", text: "scenarios: " + bits.join(", ") }));
        } else {
            ui.inspector.appendChild(el("div", { className: "muted", text: "scenarios: none. it can still be rolled into a quick battle" }));
        }
        const bits = [];
        if (row["soldiers"]) {
            bits.push(String(row["soldiers"]) + " soldiers");
        }
        if (row["vehicles"]) {
            bits.push(String(row["vehicles"]) + " vehicles");
        }
        if (row["missing"]) {
            bits.push(String(row["missing"]) + " missing");
        }
        ui.inspector.appendChild(el("div", { className: "muted", text: bits.join(", ") || "no members" }));
        if (row["notes"] && row["notes"].length) {
            ui.inspector.appendChild(el("div", { className: "muted", text: row["notes"].join(" ") }));
        }
        if (row["flags"] && row["flags"].length) {
            ui.inspector.appendChild(el("div", { className: "error", text: row["flags"].join(" · ") }));
        }
        const compare = el("button", {
            text: tool.compared.indexOf(row["key"]) !== -1 ? "Remove from compare" : "Add to compare",
            className: tool.compared.indexOf(row["key"]) !== -1 ? "active" : "",
            onClick: () => {
                tool.show_toggle(row["key"]);
                redraw_tool(tool);
                refresh(true);
            },
        });
        ui.inspector.appendChild(compare);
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
                redraw_tool(tool);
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
        ui.status.textContent = tool.status || (tool.focus_name || "squad data");
        render_error_banner(ui, tool);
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
        const source = await read_repo_game_data(state);
        if (source == null) {
            tool.log_activity("could not read code/data/game_data.ts from the connected folder", "warn");
            refresh(true);
            return;
        }
        const conflicts = baseline_conflicts(source, "squad_data", updates, SQUAD_FIELDS);
        if (conflicts.length) {
            notice_problem(tool, conflicts.join("; "));
            refresh(true);
            return;
        }
        const patch = build_patch_from_rows(source, "squad_data", updates);
        if (patch.warnings.length) {
            notice_problem(tool, patch.warnings.join("; "));
            refresh(true);
            return;
        }
        state.pending_patch = patch;
        state.pending_updates = updates;
        state.pending_source = source;
        show_save_modal(ui.modal, ui.modal_body, patch);
    }

    async function confirm_save(): Promise<void> {
        const patch = state.pending_patch;
        if (!patch) {
            return;
        }
        try {
            const source = await read_repo_game_data(state);
            if (source == null) {
                tool.log_activity("could not re-read code/data/game_data.ts before writing", "warn");
                refresh(true);
                return;
            }
            if (source !== state.pending_source) {
                notice_problem(tool, "game_data.ts changed on disk after the diff was prepared; save cancelled");
                ui.modal.classList.remove("open");
                refresh(true);
                return;
            }
            const conflicts = baseline_conflicts(source, "squad_data", state.pending_updates || [], SQUAD_FIELDS);
            if (conflicts.length) {
                notice_problem(tool, conflicts.join("; "));
                ui.modal.classList.remove("open");
                refresh(true);
                return;
            }
            await write_game_data(state, patch.new_text);
            tool.commit_saved();
            tool.log_activity("saved squad_data rows to game_data.ts");
            ui.modal.classList.remove("open");
            state.pending_patch = null;
        } catch (err) {
            tool.report_error(err);
        }
        refresh(true);
    }

    function add_filter_buttons(parent: any, values: string[], current: () => string, apply: (value: string) => void): any {
        const map: any = {};
        for (let i = 0; i < values.length; i++) {
            const value = values[i];
            const btn = el("button", { text: value });
            btn.addEventListener("click", () => {
                apply(value);
                tool.scroll = 0;
                redraw_tool(tool);
                refresh(true);
            });
            map[value] = btn;
            parent.appendChild(btn);
        }
        void current;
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

        panel.appendChild(el("h2", { text: "Squads" }));
        const picker = el("div", { className: "card" });
        ui.search = el("input", { className: "grow", type: "search", placeholder: "Search squads" });
        ui.search.style.width = "100%";
        ui.search.addEventListener("input", () => {
            tool.filter_text = ui.search.value;
            tool.scroll = 0;
            redraw_tool(tool);
            refresh(true);
        });
        picker.appendChild(ui.search);
        const factions = el("div", { className: "row filters" });
        ui.faction_buttons = add_filter_buttons(factions, ["all", "german", "soviet", "civilian"], () => tool.filter_faction, (value) => {
            tool.filter_faction = value;
        });
        picker.appendChild(factions);
        const years = el("div", { className: "row filters" });
        ui.year_buttons = add_filter_buttons(years, ["any", "1944", "1945"], () => tool.filter_year, (value) => {
            tool.filter_year = value;
        });
        picker.appendChild(years);
        ui.category_select = el("select");
        for (let i = 0; i < CATEGORY_ORDER.length; i++) {
            ui.category_select.appendChild(el("option", { value: CATEGORY_ORDER[i], text: CATEGORY_ORDER[i] }));
        }
        ui.category_select.addEventListener("change", () => {
            tool.filter_category = ui.category_select.value;
            tool.scroll = 0;
            redraw_tool(tool);
            refresh(true);
        });
        picker.appendChild(ui.category_select);
        ui.category_buttons = {};
        const modes = el("div", { className: "row filters" });
        ui.mode_buttons = add_filter_buttons(modes, ["roster", "table"], () => tool.mode, (value) => {
            tool.mode = value;
        });
        modes.appendChild(el("button", {
            text: "Compare shown",
            onClick: () => {
                tool.compare_visible();
                redraw_tool(tool);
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
                redraw_tool(tool);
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
    const banner = mount_error_banner(panel, tool, () => refresh(true));
    ui.error_banner = banner.banner;
    ui.error_text = banner.text;
    resize_studio_canvas(tool, host);
    tool.studio_host = { refresh: () => refresh(false) };
    tool.log_activity("squad studio ready");
    refresh(true);
    ensure_main_table();
    G.addEventListener("resize", () => resize_studio_canvas(tool, host));
    void SQUAD_FIELDS;
}
