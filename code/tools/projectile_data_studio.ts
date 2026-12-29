/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * Browser studio for projectile_data. HTML search, filters, list,
 * inspector, pending-change undo, copy, and optional File System Access
 * saves. The canvas keeps the penetration chart and hover readout.
 * Click a list round to plot it, and click again to remove it.
 */

import { PROJECTILE_FIELDS } from "./game_data_patcher.js";
import { ProjectileReview, RANGE_COLUMNS, format_diameter } from "./projectile_data_tool.js";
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

function rgb_color(color: any): string {
    if (!color) {
        return "transparent";
    }
    return "rgb(" + String(color[0]) + "," + String(color[1]) + "," + String(color[2]) + ")";
}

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
            if (!typing || state.force_inspector) {
                state.force_inspector = false;
                render_inspector();
            }
            render_pending();
            render_output();
            render_table();
            render_log();
            sync_tool_url("projectile_data_tool", tool.focus_name);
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
        ui.clear_btn.disabled = tool.plotted.length === 0;
        render_plotted_chips();
        set_table_mode(tool.mode === "table");
    }

    function render_plotted_chips(): void {
        ui.plotted_chips.innerHTML = "";
        if (!tool.plotted.length) {
            ui.plotted_chips.appendChild(el("span", {
                className: "muted",
                text: "no rounds plotted",
            }));
            return;
        }
        for (let i = 0; i < tool.plotted.length; i++) {
            const name = tool.plotted[i];
            const color = tool.color_for(name);
            const chip = el("span", {
                className: "chip" + (name === tool.focus_name ? " active" : ""),
                title: "Inspect " + name,
            });
            const swatch = el("span", { className: "swatch" });
            swatch.style.background = rgb_color(color);
            chip.appendChild(swatch);
            chip.appendChild(el("span", { text: name }));
            const remove = el("button", {
                className: "chip-remove",
                text: "×",
                title: "Remove " + name + " from plot",
            });
            remove.addEventListener("click", (ev: any) => {
                ev.stopPropagation();
                tool.plot_toggle(name);
                redraw_tool(tool);
                refresh(true);
            });
            chip.appendChild(remove);
            chip.addEventListener("click", () => {
                tool.inspect_round(name);
                redraw_tool(tool);
                refresh(true);
            });
            ui.plotted_chips.appendChild(chip);
        }
    }

    function render_list(): void {
        ui.list.innerHTML = "";
        ui.list.style.display = tool.mode === "table" ? "none" : "block";
        const rows = tool.filtered_rows();
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            const plotted = tool.plotted.indexOf(row["name"]) !== -1;
            const color = tool.color_for(row["name"]);
            const item = el("div", {
                className: "item"
                    + (row["name"] === tool.focus_name ? " active" : "")
                    + (plotted ? " plotted marked" : ""),
            });
            if (color) {
                item.style.boxShadow = "inset 3px 0 0 " + rgb_color(color);
            }
            const swatch = el("span", { className: "swatch" });
            if (color) {
                swatch.style.background = rgb_color(color);
            }
            item.appendChild(swatch);
            item.appendChild(el("span", { className: "name", text: row["name"] }));
            item.appendChild(el("span", {
                className: "muted",
                text: format_diameter(row["diameter_value"]) + " mm · " + row["use"],
            }));
            item.addEventListener("click", () => {
                tool.plot_toggle(row["name"]);
                redraw_tool(tool);
                refresh(true);
            });
            ui.list.appendChild(item);
            if (row["name"] === tool.focus_name) {
                scroll_row_into_view(ui.list, item);
            }
        }
        if (!rows.length) {
            ui.list.appendChild(el("div", { className: "muted", text: "no rounds match" }));
        }
    }

    function field_input(row: any, field: string): any {
        const stringy = field === "name" || field === "notes";
        const input = el("input", {
            type: stringy ? "text" : "number",
            value: String(row[field] == null ? "" : row[field]),
        });
        if (field === "notes" || field === "name") {
            input.style.width = "100%";
        }
        const apply = () => {
            const ok = tool.set_field(row["name"], field, input.value);
            if (!ok) {
                input.value = String(row[field] == null ? "" : row[field]);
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
            if (value !== null && value !== undefined && value !== "" && !seen[value]) {
                seen[value] = true;
                out.push(String(value));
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
            ["diameter", "mm"],
            ["use", "use"],
            ["contact_effect", "effect"],
            ["0", "0"],
            ["500", "500"],
            ["1000", "1000"],
            ["2000", "2000"],
            ["5000", "5000"],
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
            const plotted = tool.plotted.indexOf(row["name"]) !== -1;
            const color = tool.color_for(row["name"]);
            const tr = el("tr", {
                className: [
                    row["name"] === tool.focus_name ? "active" : "",
                    plotted ? "marked" : "",
                ].filter(Boolean).join(" "),
            });
            const name_cell = el("td", { text: row["name"] });
            if (color) {
                name_cell.style.boxShadow = "inset 3px 0 0 " + rgb_color(color);
            }
            tr.appendChild(name_cell);
            tr.appendChild(el("td", { text: format_diameter(row["diameter_value"]) }));
            tr.appendChild(el("td", { text: row["use"] }));
            tr.appendChild(el("td", { text: row["contact_effect"] }));
            tr.appendChild(el("td", { text: String(row["0"]) }));
            tr.appendChild(el("td", { text: String(row["500"]) }));
            tr.appendChild(el("td", { text: String(row["1000"]) }));
            tr.appendChild(el("td", { text: String(row["2000"]) }));
            tr.appendChild(el("td", { text: String(row["5000"]) }));
            tr.addEventListener("click", () => {
                tool.inspect_round(row["name"]);
                redraw_tool(tool);
                refresh(true);
            });
            body.appendChild(tr);
            if (row["name"] === tool.focus_name) {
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
        ui.inspector.appendChild(el("button", {
            text: tool.plotted.indexOf(row["name"]) !== -1 ? "Remove from plot" : "Add to plot",
            className: tool.plotted.indexOf(row["name"]) !== -1 ? "active" : "",
            onClick: () => {
                tool.plot_toggle(row["name"]);
                redraw_tool(tool);
                refresh(true);
            },
        }));
        ui.inspector.appendChild(el("div", { className: "row" }, [el("label", { text: "name" }), field_input(row, "name")]));
        ui.inspector.appendChild(el("div", { className: "row" }, [el("label", { text: "diameter" }), field_input(row, "diameter")]));
        ui.inspector.appendChild(el("div", { className: "row" }, [el("label", { text: "use" }), field_select(row, "use", unique_values("use"))]));
        ui.inspector.appendChild(el("div", { className: "row" }, [el("label", { text: "projectile_material" }), field_select(row, "projectile_material", unique_values("projectile_material"))]));
        ui.inspector.appendChild(el("div", { className: "row" }, [el("label", { text: "case_material" }), field_select(row, "case_material", unique_values("case_material"))]));
        ui.inspector.appendChild(el("div", { className: "row" }, [el("label", { text: "grain_weight" }), field_input(row, "grain_weight")]));
        ui.inspector.appendChild(el("div", { className: "row" }, [el("label", { text: "velocity" }), field_input(row, "velocity")]));
        ui.inspector.appendChild(el("div", { className: "row" }, [el("label", { text: "contact_effect" }), field_select(row, "contact_effect", unique_values("contact_effect"))]));
        ui.inspector.appendChild(el("div", { className: "row" }, [el("label", { text: "notes" }), field_input(row, "notes")]));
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
        ui.status.textContent = tool.status || (tool.focus_name || "projectile data");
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
        const conflicts = baseline_conflicts(source, "projectile_data", updates, PROJECTILE_FIELDS);
        if (conflicts.length) {
            notice_problem(tool, conflicts.join("; "));
            refresh(true);
            return;
        }
        const patch = build_patch_from_rows(source, "projectile_data", updates);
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
            const conflicts = baseline_conflicts(source, "projectile_data", state.pending_updates || [], PROJECTILE_FIELDS);
            if (conflicts.length) {
                notice_problem(tool, conflicts.join("; "));
                ui.modal.classList.remove("open");
                refresh(true);
                return;
            }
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
                redraw_tool(tool);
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
            redraw_tool(tool);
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
                redraw_tool(tool);
                refresh(true);
            },
        });
        modes.appendChild(ui.armor_btn);
        modes.appendChild(el("button", {
            text: "Plot shown",
            onClick: () => {
                tool.plot_visible();
                redraw_tool(tool);
                refresh(true);
            },
        }));
        ui.clear_btn = el("button", {
            text: "Clear plotted",
            onClick: () => {
                tool.plot_clear();
                redraw_tool(tool);
                refresh(true);
            },
        });
        modes.appendChild(ui.clear_btn);
        picker.appendChild(modes);
        picker.appendChild(el("div", {
            className: "plot-hint",
            text: "Click a round to plot it. Click again to remove it. Click a plotted chip or chart legend to inspect. In table mode, use Remove from plot or a chip ×.",
        }));
        ui.plotted_chips = el("div", { className: "row plotted-chips" });
        picker.appendChild(ui.plotted_chips);
        ui.list = el("div", { className: "list rounds" });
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
    tool.log_activity("projectile studio ready");
    refresh(true);
    ensure_main_table();
    G.addEventListener("resize", () => resize_studio_canvas(tool, host));
    void PROJECTILE_FIELDS;
}
