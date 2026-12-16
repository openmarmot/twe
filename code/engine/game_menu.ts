/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * this class contains code for the main game menu
 * custom scenario rolls a quick-battle list, then the player edits counts
 * quick battle shows both sides' squads before the map is built
 *
 *
 *
 */

//import built in modules
import * as random from "../ts_compat/random.js";
import fs from "node:fs";
import path from "node:path";

//import custom packages
import * as world_builder from "./world_builder.js";
import * as battlegroup_generator from "./battlegroup_generator.js";
import * as math_2d from "./math_2d.js";
import {
    dict_get,
    py_bool,
    py_floordiv,
    py_int,
    py_mod,
} from "../ts_compat/python_semantics.js";
import {
    py_catch,
    py_mapping_get,
    py_or,
    py_print,
    py_str,
} from "../ts_compat/py_runtime.js";

void random;
void math_2d;

function py_rjust(text: string, width: number): string {
    if (text.length >= width) {
        return text;
    }
    return " ".repeat(width - text.length) + text;
}

function py_ljust(text: string, width: number): string {
    if (text.length >= width) {
        return text;
    }
    return text + " ".repeat(width - text.length);
}

function py_capitalize(text: string): string {
    if (text.length === 0) {
        return text;
    }
    return text[0].toUpperCase() + text.slice(1).toLowerCase();
}

function py_title(text: string): string {
    return text.replace(/[A-Za-z]+/g, (word) => word[0].toUpperCase() + word.slice(1).toLowerCase());
}

function py_isdigit(value: any): boolean {
    return typeof value === "string" && value.length > 0 && /^\d+$/u.test(value);
}

function py_in(seq: any[], item: any): boolean {
    return seq.indexOf(item) !== -1;
}

// ------------------------------------------------------------------------------
export function wrap_menu_text(text: any, width: number = 58): string[] {
    // word wrap a block of text for the menu text_queue
    const lines: string[] = [];
    if (text === null) {
        return lines;
    }
    const paragraphs = py_str(text).split("\n");
    for (let p = 0; p < paragraphs.length; p++) {
        let para = paragraphs[p].trim();
        if (para === "") {
            lines.push("");
            continue;
        }
        let current = "";
        const words = para.split(/\s+/);
        for (let w = 0; w < words.length; w++) {
            const word = words[w];
            if (word === "") {
                continue;
            }
            if (current === "") {
                current = word;
            } else if (current.length + 1 + word.length <= width) {
                current = current + " " + word;
            } else {
                lines.push(current);
                current = word;
            }
        }
        if (py_bool(current)) {
            lines.push(current);
        }
    }
    return lines;
}


// rows on one custom-scenario page. up and down move the selection.
// left and right change page.
export const CUSTOM_PAGE_SIZE = 8;

// wide enough for a German column and a Soviet column on the briefing
export const QUICK_BATTLE_TWO_COLUMN_WIDTH = 1000;


// ------------------------------------------------------------------------------
export function format_squad_amount_header(cost_label: any): string {
    // column titles aligned with format_squad_amount_line
    return (
        "  # x"
        + "    "
        + py_rjust(py_str(cost_label), 6)
        + "  "
        + py_ljust("type", 22)
        + "  "
        + "squad"
    );
}


// ------------------------------------------------------------------------------
export function format_squad_amount_line(selected: any, slot: any, count: any, cost: any, squad_type: any, name: any): string {
    // one custom-scenario row. the point figure sits on the left.
    let marker: string;
    if (selected) {
        marker = ">";
    } else {
        marker = " ";
    }
    let type_text = py_str(squad_type);
    if (type_text.length > 22) {
        type_text = type_text.slice(0, 22);
    }
    return (
        marker
        + py_str(slot)
        + "  x"
        + py_ljust(py_str(count), 4)
        + py_rjust(py_str(cost), 6)
        + "  "
        + py_ljust(type_text, 22)
        + "  "
        + py_str(name)
    );
}


// ------------------------------------------------------------------------------
export function quick_battle_side_label(faction: any): string {
    // display name for a quick-battle faction key
    if (faction === "german") {
        return "German";
    }
    if (faction === "soviet") {
        return "Soviet";
    }
    if (faction === "american") {
        return "American";
    }
    if (faction === "civilian") {
        return "Civilian/Neutral";
    }
    return py_capitalize(py_str(faction));
}


// ------------------------------------------------------------------------------
export function quick_battle_names_for_faction(names: any, faction: any): string[] {
    // squad names from a mixed list that belong to one faction
    const picked: string[] = [];
    if (!py_bool(names)) {
        return picked;
    }
    for (let i = 0; i < names.length; i++) {
        const name = names[i];
        if (world_builder.squad_summary_faction(name) === faction) {
            picked.push(name);
        }
    }
    return picked;
}


// ------------------------------------------------------------------------------
export function quick_battle_force_lines(names: any): any[] {
    // count lines for one force list, still grouped by squad type
    if (!py_bool(names)) {
        return ["  none"];
    }
    const counts = world_builder.count_squad_names(names);
    const lines: any[] = [];
    // group_squad_counts keeps the summary type order. the type name itself
    // is left off so the briefing stays a short list of squads.
    const groups = world_builder.group_squad_counts(counts);
    for (let index = 0; index < groups.length; index++) {
        const rows = groups[index][1];
        // a blank line between types. the type name stays off the list.
        if (index) {
            lines.push("");
        }
        for (let r = 0; r < rows.length; r++) {
            const name = rows[r][0];
            const count = rows[r][1];
            lines.push("  " + py_str(count) + "  " + name);
        }
    }
    return lines;
}


// ------------------------------------------------------------------------------
export function quick_battle_count_label(count: number): string {
    // squad count for a section header
    let word: string;
    if (count === 1) {
        word = "squad";
    } else {
        word = "squads";
    }
    return py_str(count) + " " + word;
}


// ------------------------------------------------------------------------------
export function quick_battle_section_line(label: any, count: any): any {
    // a section header the briefing underlines. the rule is shorter than
    // the line under the faction name.
    return {
        "text": label + "  ·  " + quick_battle_count_label(count),
        "rule": true,
    };
}


// ------------------------------------------------------------------------------
export function quick_battle_side_lines(main_names: any, rein_names: any): any[] {
    // main force, then reinforcements when that side has any
    let main_count: number;
    if (py_bool(main_names)) {
        main_count = main_names.length;
    } else {
        main_count = 0;
    }
    const lines: any[] = [quick_battle_section_line("Main force", main_count)];
    const force_lines = quick_battle_force_lines(main_names);
    for (let i = 0; i < force_lines.length; i++) {
        lines.push(force_lines[i]);
    }
    if (py_bool(rein_names)) {
        lines.push("");
        lines.push(quick_battle_section_line("Reinforcements", rein_names.length));
        const rein_lines = quick_battle_force_lines(rein_names);
        for (let i = 0; i < rein_lines.length; i++) {
            lines.push(rein_lines[i]);
        }
    }
    return lines;
}


// ------------------------------------------------------------------------------
export function quick_battle_page_count(lengths: any, page_size: number): number {
    // how many pages the longer column needs
    if (page_size < 1) {
        page_size = 1;
    }
    let pages = 1;
    for (let i = 0; i < lengths.length; i++) {
        const length = lengths[i];
        if (length <= 0) {
            continue;
        }
        const count = py_floordiv(length + page_size - 1, page_size);
        if (count > pages) {
            pages = count;
        }
    }
    return pages;
}


// ------------------------------------------------------------------------------
export function quick_battle_page_slice(lines: any[], page: number, page_size: number): any[] {
    // one page of column lines. a short column is blank on later pages.
    if (page < 0) {
        page = 0;
    }
    if (page_size < 1) {
        page_size = 1;
    }
    const start = page * page_size;
    if (start >= lines.length) {
        return [];
    }
    return lines.slice(start, start + page_size);
}


export class GameMenu {
    // in game menu

    active_menu: any;
    menu_state: any;
    text_queue: any[];
    graphics_engine: any;
    current_page: number;
    player_spawn_faction: any;
    scenario_index: number;
    custom_year: any;
    custom_points: any;
    custom_side: any;
    custom_order: any;
    custom_counts: any;
    custom_budget: any;
    custom_index: any;
    custom_add_index: number;
    custom_catalog: any[];
    custom_notice: any;
    quick_battle_option: any;
    quick_forces: any;
    quick_page: number;
    quick_side: any;
    quick_columns: any;

    //---------------------------------------------------------------------------
    constructor(graphics_engine: any) {

        this.active_menu = "start"; // which menu type (debug/weapon/vehicle/etc)
        this.menu_state = "none"; // where you are in the menu

        this.text_queue = [];

        this.graphics_engine = graphics_engine;

        // used for multiple page layouts
        this.current_page = 0;

        this.player_spawn_faction = "";

        // index into world_builder.scenario_data for the Scenario menu
        this.scenario_index = 0;

        // custom scenario. reset again each time that menu is opened
        this.custom_year = 1944;
        this.custom_points = 5000;
        this.custom_side = "german";
        this.custom_order = {"german": [], "soviet": []};
        this.custom_counts = {"german": {}, "soviet": {}};
        this.custom_budget = {"german": 5000, "soviet": 7500};
        this.custom_index = {"german": 0, "soviet": 0};
        this.custom_add_index = 0;
        this.custom_catalog = [];
        this.custom_notice = "";

        // quick battle briefing. the roll is shown before the map is built.
        this.quick_battle_option = "1";
        this.quick_forces = null;
        this.quick_page = 0;
        this.quick_side = "german";
        this.quick_columns = null;

        // get the initial text going
        this.start_menu("none");
    }

    //---------------------------------------------------------------------------
    handle_input(key: any): void {
        // handle input from the user
        // called by graphics_2d_pygame when there is a suitable key press
        // key is a string corresponding to the actual key being pressed

        if (key === "esc") {
            this.deactivate_menu();
            this.change_menu("start");
        }

        if (this.active_menu === "start") {
            this.start_menu(key);
        } else if (this.active_menu === "load_save") {
            this.load_save_menu(key);
        } else if (this.active_menu === "scenario") {
            this.scenario_menu(key);
        } else if (this.active_menu === "custom_scenario") {
            this.custom_scenario_menu(key);

        } else {
            py_print("Error : active menu not recognized ", this.active_menu);
        }
    }

    //---------------------------------------------------------------------------
    change_menu(menu_name: any): void {
        // change the menu to the specified menu
        this.menu_state = "none";
        this.current_page = 0;
        // clear this just in case as it is rather inconsistently done
        this.text_queue = [];
        this.quick_columns = null;
        this.active_menu = menu_name;
        this.handle_input(null);
    }

    //---------------------------------------------------------------------------
    deactivate_menu(): void {
        // deactivate the menu
        this.active_menu = "none";
        this.menu_state = "none";
        this.text_queue = [];
        this.quick_columns = null;
    }

    //---------------------------------------------------------------------------
    load_save_menu(key: any): void {
        // load save menu
        if (this.menu_state === "none") {
            this.text_queue = [];
            this.text_queue.push("Load a save game");
            this.text_queue.push("--- List of Save files ---");

            const save_file_names: string[] = [];

            const save_folder = "./saves";
            if (fs.existsSync(save_folder)) {
                // os.listdir is directory order. readdirSync on this Node sorts.
                const listed: string[] = [];
                const dir = fs.opendirSync(save_folder);
                let entry = dir.readSync();
                while (entry !== null) {
                    listed.push(entry.name);
                    entry = dir.readSync();
                }
                dir.closeSync();
                for (let i = 0; i < listed.length; i++) {
                    const f = listed[i];
                    const full = path.join(save_folder, f);
                    let is_file = false;
                    try {
                        is_file = fs.statSync(full).isFile();
                    } catch (err) {
                        is_file = false;
                    }
                    if (is_file && f.endsWith(".sqlite")) {
                        save_file_names.push(f);
                    }
                }
            }

            if (save_file_names.length === 0) {
                this.text_queue.push("No Save Files Exist");
                this.text_queue.push("Press [Esc] to return to the main menu");
            } else {

                const files_per_page = 9;
                const total_pages = py_floordiv(save_file_names.length + files_per_page - 1, files_per_page);

                const start_index = this.current_page * files_per_page;
                const end_index = Math.min(start_index + files_per_page, save_file_names.length);

                const page = save_file_names.slice(start_index, end_index);
                for (let index = 0; index < page.length; index++) {
                    const file_name = page[index];
                    this.text_queue.push(py_str(index + 1) + " - " + file_name);
                }

                if (save_file_names.length > files_per_page) {
                    if (this.current_page < total_pages - 1) {
                        this.text_queue.push("[+] - Next page");
                    }
                    if (this.current_page > 0) {
                        this.text_queue.push("[-] - Previous page");
                    }
                }


                if (key !== null) {
                    if (py_isdigit(key)) {
                        const key_index = py_int(key) - 1;
                        if (0 <= key_index && key_index < page.length) {
                            const selected_file = save_file_names[start_index + key_index];
                            this.graphics_engine.mode = 2;
                            this.graphics_engine.strategic_map.load_campaign_from_save("saves/" + selected_file);
                            this.deactivate_menu();
                        }
                    } else if (key === "+" && this.current_page < total_pages - 1) {
                        this.current_page += 1;
                        this.load_save_menu("");
                    } else if (key === "-" && this.current_page > 0) {
                        this.current_page -= 1;
                        this.load_save_menu("");
                    }
                }
            }
        }
    }

    //---------------------------------------------------------------------------
    start_menu(key: any): void {
        // start menu
        if (this.menu_state === "none") {
            this.text_queue = [];
            this.text_queue.push("TWE: To Whatever End");
            this.text_queue.push("---------------");
            this.text_queue.push("");
            this.text_queue.push("1 - New Campaign (preview)");
            this.text_queue.push("2 - Load Campaign (preview)");
            this.text_queue.push("3 - Quick Battle (choose this)");
            this.text_queue.push("4 - Scenario");
            this.text_queue.push("5 - Custom Scenario");
            this.text_queue.push("6 - Exit");

            if (key === "1") {
                this.graphics_engine.mode = 2;
                this.graphics_engine.strategic_map.start_new_campaign();
                this.deactivate_menu();
            } else if (key === "2") {
                this.change_menu("load_save");
            } else if (key === "3") {
                this.menu_state = "faction_select";
                key = "none";
            } else if (key === "4") {
                this.change_menu("scenario");
            } else if (key === "5") {
                this.change_menu("custom_scenario");
            } else if (key === "6") {
                py_print("----------------------");
                py_print("Good Bye!");
                this.graphics_engine.quit = true;
            }
        }

        if (this.menu_state === "faction_select") {
            this.text_queue = [];
            this.text_queue.push("TWE: To Whatever End");
            this.text_queue.push("---------------");
            this.text_queue.push("Pick a Faction");
            this.text_queue.push("1 - American (not implemented)");
            this.text_queue.push("2 - German");
            this.text_queue.push("3 - Soviet");
            this.text_queue.push("4 - Civilian/Neutral");

            // note 1 is missing as americans are not implemented
            if (py_in(["2", "3", "4"], key)) {
                if (key === "1") {
                    this.player_spawn_faction = "american";
                } else if (key === "2") {
                    this.player_spawn_faction = "german";
                } else if (key === "3") {
                    this.player_spawn_faction = "soviet";
                } else if (key === "4") {
                    this.player_spawn_faction = "civilian";
                }

                this.menu_state = "battle_select";
                key = "none";
            }
        }

        if (this.menu_state === "battle_select") {
            this.text_queue = [];
            this.text_queue.push("TWE: To Whatever End");
            this.text_queue.push("---------------");
            this.text_queue.push("Pick a Quick Battle Scenario");
            this.text_queue.push("Note - balance varies wildly with code updates.");
            this.text_queue.push("The next screen lists each side.");

            this.text_queue.push("1 - 5k point random battle ");
            this.text_queue.push("2 - 10k point random battle");
            this.text_queue.push("3 - 20k point random battle");
            this.text_queue.push("4 - Reserved for testing, content will vary");
            this.text_queue.push("5 - 100v100 tank battle for benchmarking");

            if (py_in(["1", "2", "3", "4", "5"], key)) {
                this.quick_battle_option = key;
                this.quick_battle_roll();
                this.menu_state = "briefing";
                key = null;
            }
        }

        if (this.menu_state === "briefing") {
            this.quick_battle_handle_briefing(key);
            // starting the battle deactivates the menu. do not draw over that.
            if (this.active_menu !== "start") {
                return;
            }
            this.quick_battle_draw_briefing();
        }
    }

    //---------------------------------------------------------------------------
    scenario_menu(key: any): void {
        // browse and start a predefined scenario

        const scenarios = world_builder.scenario_data;
        this.text_queue = [];
        this.text_queue.push("TWE: To Whatever End");
        this.text_queue.push("---------------");

        if (!py_bool(scenarios)) {
            this.text_queue.push("No scenarios found");
            this.text_queue.push("Press [Esc] to return to the main menu");
            return;
        }

        if (this.scenario_index >= scenarios.length || this.scenario_index < 0) {
            this.scenario_index = 0;
        }

        // next / previous. wrap around so a long list stays usable
        if (py_in(["4", "+"], key)) {
            this.scenario_index = py_mod(this.scenario_index + 1, scenarios.length);
            key = null;
        } else if (py_in(["5", "-"], key)) {
            this.scenario_index = py_mod(this.scenario_index - 1, scenarios.length);
            key = null;
        }

        const s = scenarios[this.scenario_index];
        const total = scenarios.length;
        const attacking = py_str(dict_get(s, "attacking_faction", "none"));
        const defending = py_str(dict_get(s, "defending_faction", "none"));
        const year = dict_get(s, "year", "");
        const map_parts = [];
        const area_text = py_str(dict_get(s, "map_areas", ""));
        const area_bits = area_text.split(",");
        for (let i = 0; i < area_bits.length; i++) {
            let part = area_bits[i].trim().replace(/_/g, " ");
            if (py_bool(part)) {
                map_parts.push(py_title(part));
            }
        }
        const map_areas = map_parts.join(", ");

        this.text_queue.push(
            "Scenario  " + py_str(this.scenario_index + 1) + " / " + py_str(total)
        );
        this.text_queue.push(py_str(dict_get(s, "name", "Unnamed")));
        this.text_queue.push("Year " + py_str(year));
        if (py_in(["none", "contested"], defending)) {
            this.text_queue.push(
                "Meeting engagement  (" + defending + ")"
            );
        } else {
            this.text_queue.push(
                py_capitalize(attacking)
                + " attacking  /  "
                + py_capitalize(defending)
                + " defending"
            );
        }
        this.text_queue.push("Map: " + map_areas);
        this.text_queue.push("---------------");
        const wrapped = wrap_menu_text(dict_get(s, "description", ""));
        for (let i = 0; i < wrapped.length; i++) {
            this.text_queue.push(wrapped[i]);
        }
        this.text_queue.push("---------------");
        this.text_queue.push("1 - Play as German");
        this.text_queue.push("2 - Play as Soviet");
        this.text_queue.push("3 - Play as Civilian/Neutral");
        this.text_queue.push("4 - Next scenario");
        this.text_queue.push("5 - Previous scenario");

        let faction = null;
        if (key === "1") {
            faction = "german";
        } else if (key === "2") {
            faction = "soviet";
        } else if (key === "3") {
            faction = "civilian";
        } else {
            faction = null;
        }

        if (faction !== null) {
            this.player_spawn_faction = faction;
            this.deactivate_menu();
            this.graphics_engine.load_scenario(faction, s);
        }
    }

    //---------------------------------------------------------------------------
    custom_scenario_menu(key: any): void {
        // pick a year and points, edit the rolled squad lists, then start

        // change_menu sets menu_state to none before the first draw
        if (this.menu_state === "none") {
            this.custom_scenario_reset();
            this.menu_state = "setup";
        }

        if (this.menu_state === "setup") {
            this.custom_scenario_handle_setup(key);
        } else if (this.menu_state === "edit") {
            this.custom_scenario_handle_edit(key);
        } else if (this.menu_state === "add") {
            this.custom_scenario_handle_add(key);
        } else if (this.menu_state === "confirm_roll") {
            this.custom_scenario_handle_confirm_roll(key);
        } else if (this.menu_state === "play_as") {
            this.custom_scenario_handle_play_as(key);
        }

        // starting the battle deactivates the menu. do not draw over that.
        if (this.active_menu !== "custom_scenario") {
            return;
        }

        if (this.menu_state === "setup") {
            this.custom_scenario_draw_setup();
        } else if (this.menu_state === "edit") {
            this.custom_scenario_draw_edit();
        } else if (this.menu_state === "add") {
            this.custom_scenario_draw_add();
        } else if (this.menu_state === "confirm_roll") {
            this.custom_scenario_draw_confirm_roll();
        } else if (this.menu_state === "play_as") {
            this.custom_scenario_draw_play_as();
        }
    }

    //---------------------------------------------------------------------------
    custom_scenario_reset(): void {
        // default year, points, and empty lists
        this.custom_year = 1944;
        this.custom_points = 5000;
        this.custom_side = "german";
        this.custom_order = {"german": [], "soviet": []};
        this.custom_counts = {"german": {}, "soviet": {}};
        this.custom_budget = {"german": 5000, "soviet": 7500};
        this.custom_index = {"german": 0, "soviet": 0};
        this.custom_add_index = 0;
        this.custom_catalog = [];
        this.custom_notice = "";
    }

    //---------------------------------------------------------------------------
    custom_scenario_set_points(points: any): void {
        // keep the budget on a 500 point step between 500 and 20000
        try {
            points = py_int(points);
        } catch (err) {
            if (py_catch(err, ["TypeError", "ValueError"])) {
                return;
            }
            throw err;
        }
        if (points < 500) {
            points = 500;
        }
        if (points > 20000) {
            points = 20000;
        }
        this.custom_points = py_int(points / 500) * 500;
    }

    //---------------------------------------------------------------------------
    custom_scenario_apply_roll(result: any): void {
        // store a fresh roll for both sides
        const sides = ["german", "soviet"];
        for (let i = 0; i < sides.length; i++) {
            const side = sides[i];
            const counted = world_builder.squad_counts_from_names(
                result[side]
            );
            this.custom_order[side] = counted[0];
            this.custom_counts[side] = counted[1];
            this.custom_index[side] = 0;
        }
        this.custom_budget["german"] = result["german_budget"];
        this.custom_budget["soviet"] = result["soviet_budget"];
        this.custom_year = result["year"];
        this.custom_side = "german";
    }

    //---------------------------------------------------------------------------
    custom_scenario_side_total_line(side: any, mark: boolean = true): string {
        // live point total for one side, next to the budget it was rolled from
        const total = world_builder.squad_force_cost(
            this.custom_order[side], this.custom_counts[side]
        );
        let label: string;
        if (side === "german") {
            label = "German";
        } else {
            label = "Soviet";
        }
        let marker: string;
        if (mark && side === this.custom_side) {
            marker = ">";
        } else {
            marker = " ";
        }
        const budget = py_mapping_get(this.custom_budget, side, 0);
        return (
            marker
            + " "
            + label
            + "  "
            + py_str(total)
            + " pts"
            + "   (budget "
            + py_str(budget)
            + ")"
        );
    }

    //---------------------------------------------------------------------------
    custom_scenario_clamp_index(): void {
        // keep the selected row inside the side that is on screen
        const side = this.custom_side;
        const order = this.custom_order[side];
        let index = py_mapping_get(this.custom_index, side, 0);
        if (!py_bool(order)) {
            this.custom_index[side] = 0;
            return;
        }
        if (index >= order.length) {
            index = order.length - 1;
        }
        if (index < 0) {
            index = 0;
        }
        this.custom_index[side] = index;
    }

    //---------------------------------------------------------------------------
    custom_scenario_selected_name(): any {
        // squad name on the selected row, or None when that side is empty
        const order = this.custom_order[this.custom_side];
        if (!py_bool(order)) {
            return null;
        }
        this.custom_scenario_clamp_index();
        return order[this.custom_index[this.custom_side]];
    }

    //---------------------------------------------------------------------------
    custom_scenario_page(length: number, index: number): number[] {
        // page, page count, and the slice of rows that fit on one screen
        const page_size = CUSTOM_PAGE_SIZE;
        if (length <= 0) {
            return [0, 1, 0, 0];
        }
        if (index < 0) {
            index = 0;
        }
        if (index >= length) {
            index = length - 1;
        }
        const page = py_int(index / page_size);
        const pages = py_int((length + page_size - 1) / page_size);
        const start = page * page_size;
        let end = start + page_size;
        if (end > length) {
            end = length;
        }
        return [page, pages, start, end];
    }

    //---------------------------------------------------------------------------
    custom_scenario_shift_index(index: number, length: number, key: any): number {
        // move a list cursor. up and down by one, left and right by a page.
        if (length <= 0) {
            return 0;
        }
        if (index < 0) {
            index = 0;
        }
        if (index >= length) {
            index = length - 1;
        }
        if (key === "up") {
            if (index > 0) {
                index -= 1;
            }
        } else if (key === "down") {
            if (index < length - 1) {
                index += 1;
            }
        } else if (py_in(["left", "right"], key)) {
            const paged = this.custom_scenario_page(length, index);
            const page = paged[0];
            const pages = paged[1];
            const start = paged[2];
            const offset = index - start;
            let new_page: number;
            if (key === "left") {
                new_page = page - 1;
            } else {
                new_page = page + 1;
            }
            if (new_page < 0 || new_page >= pages) {
                return index;
            }
            index = new_page * CUSTOM_PAGE_SIZE + offset;
            if (index >= length) {
                index = length - 1;
            }
        }
        return index;
    }

    //---------------------------------------------------------------------------
    custom_scenario_related_count(name: any): number {
        // copies of this squad already fielded, including camo skins
        const counts = this.custom_counts[this.custom_side];
        const groups = battlegroup_generator.get_camo_groups(
            world_builder.squad_data
        );
        const related = battlegroup_generator.related_squad_names(name, groups);
        let total = 0;
        for (let i = 0; i < related.length; i++) {
            total += py_mapping_get(counts, related[i], 0);
        }
        return total;
    }

    //---------------------------------------------------------------------------
    custom_scenario_give_squad(name: any, amount: number): void {
        // add or remove copies of one squad on the side being edited
        if (name === null || amount === 0) {
            return;
        }
        const side = this.custom_side;
        const order = this.custom_order[side];
        const counts = this.custom_counts[side];
        if (!Object.prototype.hasOwnProperty.call(counts, name)) {
            if (amount < 0) {
                return;
            }
            order.push(name);
            counts[name] = 0;
        }
        counts[name] += amount;
        if (counts[name] <= 0) {
            delete counts[name];
            const at = order.indexOf(name);
            if (at !== -1) {
                order.splice(at, 1);
            }
            this.custom_scenario_clamp_index();
        } else {
            const at = order.indexOf(name);
            if (at === -1) {
                const err: any = new Error(py_str(name) + " is not in list");
                err.name = "ValueError";
                throw err;
            }
            this.custom_index[side] = at;
        }
    }

    //---------------------------------------------------------------------------
    custom_scenario_open_add(): void {
        // catalog of squads this side can field in the chosen year
        this.custom_catalog = world_builder.custom_scenario_squad_choices(
            this.custom_side, this.custom_year
        );
        this.custom_add_index = 0;
        this.menu_state = "add";
    }

    //---------------------------------------------------------------------------
    custom_scenario_choice_line(key_label: any, text: any, selected: any): string {
        // a setup-screen choice. the current one is marked
        let line = key_label + " - " + text;
        if (selected) {
            line = line + "   <";
        }
        return line;
    }

    //---------------------------------------------------------------------------
    custom_scenario_draw_setup(): void {
        // year and point budget
        const ranged = world_builder.custom_scenario_budget_range(
            this.custom_points, this.custom_year
        );
        const german_budget = ranged[0];
        const soviet_low = ranged[1];
        const soviet_high = ranged[2];
        const advantage = battlegroup_generator.soviet_advantage_percent_range(
            this.custom_year
        );
        const low = advantage[0];
        const high = advantage[1];
        this.text_queue = [];
        this.text_queue.push("TWE: To Whatever End");
        this.text_queue.push("Custom Scenario");
        this.text_queue.push("---------------");
        this.text_queue.push("Pick a year and a point budget.");
        this.text_queue.push("Each side gets a squad list rolled");
        this.text_queue.push("the same way as a quick battle.");
        this.text_queue.push(
            "Soviets get " + py_str(low) + "% to " + py_str(high) + "% more points."
        );
        this.text_queue.push("You can change the squad counts next.");
        this.text_queue.push("---------------");
        this.text_queue.push("Year");
        this.text_queue.push(this.custom_scenario_choice_line(
            "1", "1944", this.custom_year === 1944
        ));
        this.text_queue.push(this.custom_scenario_choice_line(
            "2", "1945", this.custom_year === 1945
        ));
        this.text_queue.push("---------------");
        this.text_queue.push("Points  " + py_str(this.custom_points));
        this.text_queue.push(this.custom_scenario_choice_line(
            "3", "2500", this.custom_points === 2500
        ));
        this.text_queue.push(this.custom_scenario_choice_line(
            "4", "5000", this.custom_points === 5000
        ));
        this.text_queue.push(this.custom_scenario_choice_line(
            "5", "10000", this.custom_points === 10000
        ));
        this.text_queue.push("+ - Add 500 points");
        this.text_queue.push("- - Subtract 500 points");
        this.text_queue.push("500 to 20000");
        this.text_queue.push("---------------");
        this.text_queue.push("German budget  " + py_str(german_budget));
        this.text_queue.push(
            "Soviet budget  " + py_str(soviet_low) + " to " + py_str(soviet_high)
        );
        this.text_queue.push("---------------");
        this.text_queue.push("6 - Generate forces");
        this.text_queue.push("Esc - Main menu");
    }

    //---------------------------------------------------------------------------
    custom_scenario_draw_edit(): void {
        // squad counts for the side being edited, and both point totals
        this.custom_scenario_clamp_index();
        const side = this.custom_side;
        const order = this.custom_order[side];
        const counts = this.custom_counts[side];
        const index = this.custom_index[side];
        const paged = this.custom_scenario_page(order.length, index);
        const page = paged[0];
        const pages = paged[1];
        const start = paged[2];
        const end = paged[3];

        let units = 0;
        for (let i = 0; i < order.length; i++) {
            units += py_mapping_get(counts, order[i], 0);
        }
        let side_label: string;
        if (side === "german") {
            side_label = "German";
        } else {
            side_label = "Soviet";
        }

        this.text_queue = [];
        this.text_queue.push("TWE: To Whatever End");
        this.text_queue.push("Custom Scenario    Year " + py_str(this.custom_year));
        this.text_queue.push(this.custom_scenario_side_total_line("german"));
        this.text_queue.push(this.custom_scenario_side_total_line("soviet"));
        this.text_queue.push("---------------");
        this.text_queue.push(
            side_label
            + " list    "
            + py_str(units)
            + " squads    page "
            + py_str(page + 1)
            + " / "
            + py_str(pages)
        );
        if (!py_bool(order)) {
            this.text_queue.push("No squads on this side yet");
        } else {
            this.text_queue.push(format_squad_amount_header("total"));
            let slot = 1;
            for (let row_index = start; row_index < end; row_index++) {
                const name = order[row_index];
                const count = py_mapping_get(counts, name, 0);
                const info = py_mapping_get(world_builder.squad_data, name, {});
                const line_cost = world_builder.squad_unit_cost(name) * count;
                this.text_queue.push(format_squad_amount_line(
                    row_index === index,
                    slot,
                    count,
                    line_cost,
                    py_mapping_get(info, "type", ""),
                    name,
                ));
                slot += 1;
            }
        }

        this.text_queue.push("---------------");
        const selected = this.custom_scenario_selected_name();
        if (selected !== null) {
            const each = world_builder.squad_unit_cost(selected);
            this.text_queue.push(
                "Selected  " + selected + "    " + py_str(each) + " pts each"
            );
        }
        this.text_queue.push("Up / Down - Select a squad");
        this.text_queue.push("+ - Add one of the selected squad");
        this.text_queue.push("- - Remove one of the selected squad");
        this.text_queue.push("[ - German list");
        this.text_queue.push("] - Soviet list");
        this.text_queue.push("Left / Right - Change page");
        this.text_queue.push("9 - Add a squad that is not listed");
        this.text_queue.push("r - Roll both sides again");
        this.text_queue.push("0 - Start battle");
        this.text_queue.push("Esc - Main menu");
        if (py_bool(this.custom_notice)) {
            this.text_queue.push(this.custom_notice);
        }
    }

    //---------------------------------------------------------------------------
    custom_scenario_draw_add(): void {
        // every squad this side can field. adding one updates the point total.
        const length = this.custom_catalog.length;
        if (length <= 0) {
            this.custom_add_index = 0;
        } else if (this.custom_add_index >= length) {
            this.custom_add_index = length - 1;
        } else if (this.custom_add_index < 0) {
            this.custom_add_index = 0;
        }
        const paged = this.custom_scenario_page(
            length, this.custom_add_index
        );
        const page = paged[0];
        const pages = paged[1];
        const start = paged[2];
        const end = paged[3];

        let side_label: string;
        if (this.custom_side === "german") {
            side_label = "German";
        } else {
            side_label = "Soviet";
        }

        this.text_queue = [];
        this.text_queue.push("TWE: To Whatever End");
        this.text_queue.push(
            "Add a " + side_label + " squad    " + py_str(this.custom_year)
        );
        this.text_queue.push(this.custom_scenario_side_total_line("german"));
        this.text_queue.push(this.custom_scenario_side_total_line("soviet"));
        this.text_queue.push("Squads this side can field in this year.");
        this.text_queue.push("The count includes a camo skin of that squad.");
        this.text_queue.push(
            "page "
            + py_str(page + 1)
            + " / "
            + py_str(pages)
        );
        if (length === 0) {
            this.text_queue.push("No squads for this side");
        } else {
            this.text_queue.push(format_squad_amount_header("each"));
            let slot = 1;
            for (let row_index = start; row_index < end; row_index++) {
                const name = this.custom_catalog[row_index];
                const info = py_mapping_get(world_builder.squad_data, name, {});
                this.text_queue.push(format_squad_amount_line(
                    row_index === this.custom_add_index,
                    slot,
                    this.custom_scenario_related_count(name),
                    world_builder.squad_unit_cost(name),
                    py_mapping_get(info, "type", ""),
                    name,
                ));
                slot += 1;
            }
        }
        this.text_queue.push("---------------");
        if (length > 0) {
            const selected = this.custom_catalog[this.custom_add_index];
            const each = world_builder.squad_unit_cost(selected);
            this.text_queue.push(
                "Selected  " + selected + "    " + py_str(each) + " pts each"
            );
        }
        this.text_queue.push("Up / Down - Select a squad");
        this.text_queue.push("+ - Add one of the selected squad");
        this.text_queue.push("- - Remove one of the selected squad");
        this.text_queue.push("[ - German squads");
        this.text_queue.push("] - Soviet squads");
        this.text_queue.push("Left / Right - Change page");
        this.text_queue.push("0 - Back to the lists");
        this.text_queue.push("Esc - Main menu");
    }

    //---------------------------------------------------------------------------
    custom_scenario_draw_confirm_roll(): void {
        // confirm replacing both edited lists
        this.text_queue = [];
        this.text_queue.push("TWE: To Whatever End");
        this.text_queue.push("Custom Scenario");
        this.text_queue.push("---------------");
        this.text_queue.push("Roll again?");
        this.text_queue.push("This replaces the German and Soviet lists.");
        this.text_queue.push("Year " + py_str(this.custom_year));
        this.text_queue.push(
            "German budget  " + py_str(py_mapping_get(this.custom_budget, "german", 0))
        );
        this.text_queue.push(
            "Soviet budget  " + py_str(py_mapping_get(this.custom_budget, "soviet", 0))
        );
        this.text_queue.push("---------------");
        this.text_queue.push("1 - Roll again");
        this.text_queue.push("0 - Keep the current lists");
    }

    //---------------------------------------------------------------------------
    custom_scenario_draw_play_as(): void {
        // who the player spawns as
        this.text_queue = [];
        this.text_queue.push("TWE: To Whatever End");
        this.text_queue.push("Custom Scenario");
        this.text_queue.push("Year " + py_str(this.custom_year));
        this.text_queue.push(
            this.custom_scenario_side_total_line("german", false)
        );
        this.text_queue.push(
            this.custom_scenario_side_total_line("soviet", false)
        );
        this.text_queue.push("---------------");
        this.text_queue.push("Pick who you play");
        this.text_queue.push("1 - German");
        this.text_queue.push("2 - Soviet");
        this.text_queue.push("3 - Civilian/Neutral");
        this.text_queue.push("0 - Back");
    }

    //---------------------------------------------------------------------------
    custom_scenario_handle_setup(key: any): void {
        // year, budget, then roll
        if (key === null || key === "none") {
            return;
        }
        if (key === "1") {
            this.custom_year = 1944;
        } else if (key === "2") {
            this.custom_year = 1945;
        } else if (key === "3") {
            this.custom_scenario_set_points(2500);
        } else if (key === "4") {
            this.custom_scenario_set_points(5000);
        } else if (key === "5") {
            this.custom_scenario_set_points(10000);
        } else if (key === "+") {
            this.custom_scenario_set_points(this.custom_points + 500);
        } else if (key === "-") {
            this.custom_scenario_set_points(this.custom_points - 500);
        } else if (key === "6") {
            const result = world_builder.generate_custom_scenario_forces(
                this.custom_points, this.custom_year
            );
            this.custom_scenario_apply_roll(result);
            this.custom_notice = "";
            this.menu_state = "edit";
        }
    }

    //---------------------------------------------------------------------------
    custom_scenario_handle_edit(key: any): void {
        // change counts, switch side, or leave for add / roll / start
        if (key === null || key === "none") {
            return;
        }
        this.custom_notice = "";
        this.custom_scenario_clamp_index();
        const order = this.custom_order[this.custom_side];
        if (py_in(["up", "down", "left", "right"], key)) {
            this.custom_index[this.custom_side] = this.custom_scenario_shift_index(
                this.custom_index[this.custom_side], order.length, key
            );
        } else if (key === "+") {
            this.custom_scenario_give_squad(
                this.custom_scenario_selected_name(), 1
            );
        } else if (key === "-") {
            this.custom_scenario_give_squad(
                this.custom_scenario_selected_name(), -1
            );
        } else if (key === "[") {
            this.custom_side = "german";
        } else if (key === "]") {
            this.custom_side = "soviet";
        } else if (key === "9") {
            this.custom_scenario_open_add();
        } else if (key === "r") {
            this.menu_state = "confirm_roll";
        } else if (key === "0") {
            let german_units = 0;
            const german_counts = Object.keys(this.custom_counts["german"]);
            for (let i = 0; i < german_counts.length; i++) {
                german_units += this.custom_counts["german"][german_counts[i]];
            }
            let soviet_units = 0;
            const soviet_counts = Object.keys(this.custom_counts["soviet"]);
            for (let i = 0; i < soviet_counts.length; i++) {
                soviet_units += this.custom_counts["soviet"][soviet_counts[i]];
            }
            if (german_units <= 0 && soviet_units <= 0) {
                this.custom_notice = "Add at least one squad before starting";
            } else {
                this.menu_state = "play_as";
            }
        }
    }

    //---------------------------------------------------------------------------
    custom_scenario_handle_add(key: any): void {
        // add one copy of a catalog squad. the point total updates on the draw.
        if (key === null || key === "none") {
            return;
        }
        const length = this.custom_catalog.length;
        if (py_in(["up", "down", "left", "right"], key)) {
            this.custom_add_index = this.custom_scenario_shift_index(
                this.custom_add_index, length, key
            );
        } else if (key === "+" && length > 0) {
            this.custom_scenario_give_squad(
                this.custom_catalog[this.custom_add_index], 1
            );
        } else if (key === "-" && length > 0) {
            this.custom_scenario_give_squad(
                this.custom_catalog[this.custom_add_index], -1
            );
        } else if (key === "[") {
            this.custom_side = "german";
            this.custom_scenario_open_add();
        } else if (key === "]") {
            this.custom_side = "soviet";
            this.custom_scenario_open_add();
        } else if (key === "0") {
            this.menu_state = "edit";
        }
    }

    //---------------------------------------------------------------------------
    custom_scenario_handle_confirm_roll(key: any): void {
        // replace both lists, or go back
        if (key === null || key === "none") {
            return;
        }
        if (key === "1") {
            const result = world_builder.generate_custom_scenario_forces(
                this.custom_points, this.custom_year
            );
            this.custom_scenario_apply_roll(result);
            this.custom_notice = "Rolled a new list for both sides";
            this.menu_state = "edit";
        } else if (key === "0") {
            this.menu_state = "edit";
        }
    }

    //---------------------------------------------------------------------------
    custom_scenario_handle_play_as(key: any): void {
        // spawn faction, then load the battle from the edited lists
        if (key === null || key === "none") {
            return;
        }
        if (key === "0") {
            this.menu_state = "edit";
            return;
        }
        let faction: any = null;
        if (key === "1") {
            faction = "german";
        } else if (key === "2") {
            faction = "soviet";
        } else if (key === "3") {
            faction = "civilian";
        } else {
            return;
        }
        const german = world_builder.expand_squad_counts(
            this.custom_order["german"], this.custom_counts["german"]
        );
        const soviet = world_builder.expand_squad_counts(
            this.custom_order["soviet"], this.custom_counts["soviet"]
        );
        const year = this.custom_year;
        this.deactivate_menu();
        this.graphics_engine.load_custom_scenario(
            faction, year, german, soviet
        );
    }

    //---------------------------------------------------------------------------
    quick_battle_roll(): void {
        // roll both sides. the map is built later, when the battle starts.
        this.quick_forces = world_builder.roll_quick_battle_forces(
            this.quick_battle_option
        );
        this.quick_page = 0;
        this.quick_side = "german";
    }

    //---------------------------------------------------------------------------
    quick_battle_two_columns(): boolean {
        // true when the window can show German and Soviet side by side
        const size = this.graphics_engine.screen_size;
        if (size === null) {
            return true;
        }
        return py_int(size[0]) >= QUICK_BATTLE_TWO_COLUMN_WIDTH;
    }

    //---------------------------------------------------------------------------
    quick_battle_sides(): string[] {
        // german and soviet, plus any other faction that actually rolled
        const sides = ["german", "soviet"];
        if (this.quick_forces === null) {
            return sides;
        }
        let names = (py_or(py_mapping_get(this.quick_forces, "squads", null), []) as any[]).slice();
        const rein = (py_or(py_mapping_get(this.quick_forces, "reinforcement_squads", null), []) as any[]).slice();
        names = names.concat(rein);
        for (let i = 0; i < names.length; i++) {
            const faction = world_builder.squad_summary_faction(names[i]);
            if (faction === "unknown") {
                continue;
            }
            if (sides.indexOf(faction) === -1) {
                sides.push(faction);
            }
        }
        return sides;
    }

    //---------------------------------------------------------------------------
    quick_battle_side_names(faction: any): any[] {
        // main-force names and reinforcement names for one side
        const forces = this.quick_forces;
        if (forces === null) {
            return [[], []];
        }
        const main = quick_battle_names_for_faction(
            py_mapping_get(forces, "squads", null), faction
        );
        const rein = quick_battle_names_for_faction(
            py_mapping_get(forces, "reinforcement_squads", null), faction
        );
        return [main, rein];
    }

    //---------------------------------------------------------------------------
    quick_battle_defender_line(): string {
        // who holds the map, using the same words as the scenario menu
        let faction = "none";
        if (this.quick_forces !== null) {
            faction = py_mapping_get(this.quick_forces, "defending_faction", "none");
        }
        if (py_in(["none", "contested", "mixed"], faction)) {
            return "Meeting engagement (" + py_str(faction) + ")";
        }
        return quick_battle_side_label(faction) + " defending";
    }

    //---------------------------------------------------------------------------
    quick_battle_map_line(): string {
        // map areas picked with this roll
        let areas: any[] = [];
        if (this.quick_forces !== null) {
            areas = py_or(py_mapping_get(this.quick_forces, "map_areas", null), []);
        }
        const parts = [];
        for (let i = 0; i < areas.length; i++) {
            parts.push(py_title(py_str(areas[i]).replace(/_/g, " ")));
        }
        if (!py_bool(parts)) {
            parts.push("Town");
        }
        return "Map: " + parts.join(", ");
    }

    //---------------------------------------------------------------------------
    quick_battle_faction_budget(faction: any): any {
        // point budget rolled for this side. test battles have none.
        const forces = this.quick_forces;
        if (forces === null) {
            return 0;
        }
        let budget: any;
        if (faction === "german") {
            budget = py_mapping_get(forces, "german_budget", 0);
        } else if (faction === "soviet") {
            budget = py_mapping_get(forces, "soviet_budget", 0);
        } else {
            budget = 0;
        }
        if (!py_bool(budget)) {
            return 0;
        }
        return budget;
    }

    //---------------------------------------------------------------------------
    quick_battle_title(): string {
        // heading for the battle that was picked
        const option = py_str(this.quick_battle_option);
        if (option === "4") {
            return "Test battle";
        }
        if (option === "5") {
            return "100 vs 100 tanks";
        }
        return "Quick Battle";
    }

    //---------------------------------------------------------------------------
    quick_battle_handle_briefing(key: any): void {
        // page, roll again, or start the battle with the forces on screen
        if (key === null || key === "none") {
            return;
        }
        if (this.quick_forces === null) {
            return;
        }
        if (py_in(["right", "down"], key)) {
            this.quick_page += 1;
        } else if (py_in(["left", "up"], key)) {
            this.quick_page -= 1;
        } else if (key === "r") {
            this.quick_battle_roll();
        } else if (py_in(["[", "]"], key) && !this.quick_battle_two_columns()) {
            const sides = this.quick_battle_sides();
            let index: number;
            if (sides.indexOf(this.quick_side) === -1) {
                index = 0;
            } else {
                index = sides.indexOf(this.quick_side);
            }
            if (key === "]") {
                index += 1;
            } else {
                index -= 1;
            }
            this.quick_side = sides[py_mod(index, sides.length)];
            this.quick_page = 0;
        } else if (key === "space") {
            this.quick_battle_start();
        }
    }

    //---------------------------------------------------------------------------
    quick_battle_start(): void {
        // load the map from the roll on screen. do not roll again.
        if (this.quick_forces === null) {
            return;
        }
        const forces = this.quick_forces;
        const faction = this.player_spawn_faction;
        this.deactivate_menu();
        this.graphics_engine.load_quick_battle_forces(faction, forces);
    }

    //---------------------------------------------------------------------------
    quick_battle_draw_briefing(): void {
        // header, one column per side, and the keys that leave this screen
        if (this.quick_forces === null) {
            this.quick_columns = null;
            this.text_queue = ["No forces rolled"];
            return;
        }

        const year = py_mapping_get(this.quick_forces, "year", "");
        const banner: any = {
            "kicker": "TWE: To Whatever End",
            "title": this.quick_battle_title(),
            "page": "",
            "facts": [
                "Year " + py_str(year),
                "Playing as " + quick_battle_side_label(
                    this.player_spawn_faction
                ),
                this.quick_battle_defender_line(),
                this.quick_battle_map_line(),
            ],
        };

        const footer = ["[Left] [Right] page"];
        if (!this.quick_battle_two_columns()) {
            footer.push("<[> <]> switch side");
        }
        footer.push("[r] roll again");
        footer.push("[Space] start");
        footer.push("[Esc] main menu");

        const layout = this.graphics_engine.briefing_layout(banner, footer);
        const page_size = layout["page_size"];
        const sides = this.quick_battle_sides();
        let shown: string[];
        if (this.quick_battle_two_columns()) {
            shown = sides;
        } else {
            if (sides.indexOf(this.quick_side) === -1) {
                this.quick_side = sides[0];
            }
            shown = [this.quick_side];
        }

        const full_lines = [];
        for (let i = 0; i < shown.length; i++) {
            const named = this.quick_battle_side_names(shown[i]);
            full_lines.push(quick_battle_side_lines(named[0], named[1]));
        }

        const lengths = [];
        for (let i = 0; i < full_lines.length; i++) {
            lengths.push(full_lines[i].length);
        }
        const pages = quick_battle_page_count(lengths, page_size);
        if (this.quick_page < 0) {
            this.quick_page = 0;
        }
        if (this.quick_page >= pages) {
            this.quick_page = pages - 1;
        }
        banner["page"] = (
            "Page " + py_str(this.quick_page + 1) + " / " + py_str(pages)
        );

        const columns = [];
        for (let index = 0; index < shown.length; index++) {
            const faction = shown[index];
            let title = quick_battle_side_label(faction).toUpperCase();
            const budget = this.quick_battle_faction_budget(faction);
            if (py_bool(budget)) {
                title = title + ": Budget " + py_str(budget);
            }
            columns.push({
                "title": title,
                "lines": quick_battle_page_slice(
                    full_lines[index], this.quick_page, page_size
                ),
            });
        }

        this.text_queue = [banner["title"]];
        for (let i = 0; i < banner["facts"].length; i++) {
            this.text_queue.push(banner["facts"][i]);
        }
        this.quick_columns = {
            "banner": banner,
            "footer": footer,
            "columns": columns,
        };
    }

    //---------------------------------------------------------------------------
    update(_time_passed_seconds: any): void {
        // update

        // make the menu auto close after a period of time

    }
}
