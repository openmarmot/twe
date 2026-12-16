/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 *
 * error/misc logging
 *
 * Node only until a browser filesystem shim exists. Importing this module
 * creates logs/<timestamp>/ under the process working directory, same as
 * the Python module creates it on import. The game runs with cwd = code/,
 * so the Python folder is code/logs/. A Node test run from the repo root
 * creates /logs/, which is gitignored.
 */

import fs from "node:fs";
import path from "node:path";

export const data_log: any[] = [];

// dictionaries are appended to this by ai_human upon death
export const human_death_log: any[] = [];

function pad(n: number, width: number = 2): string {
    return String(n).padStart(width, "0");
}

function timestamp(when: Date, sep_date: string): string {
    return when.getFullYear()
        + sep_date + pad(when.getMonth() + 1)
        + sep_date + pad(when.getDate())
        + "_" + pad(when.getHours())
        + pad(when.getMinutes())
        + pad(when.getSeconds());
}

const started = new Date();
export const log_folder = "logs/" + timestamp(started, "_");
fs.mkdirSync(log_folder, { recursive: true });

function csv_escape(value: any): string {
    if (value === null || value === undefined) {
        return "";
    }
    const text = String(value);
    if (text.indexOf(",") !== -1 || text.indexOf("\"") !== -1 || text.indexOf("\n") !== -1 || text.indexOf("\r") !== -1) {
        return "\"" + text.replace(/"/g, "\"\"") + "\"";
    }
    return text;
}

export function csv_string(dict_list: any[]): string {
    const fieldnames = Object.keys(dict_list[0]);
    const lines = [fieldnames.join(",")];
    for (const row of dict_list) {
        const cells = [];
        for (const name of fieldnames) {
            cells.push(csv_escape(row[name]));
        }
        lines.push(cells.join(","));
    }
    return lines.join("\r\n") + "\r\n";
}

// ---------------------------------------------------------------------------
export function add_data(classification: string, data: string, print_message: boolean): void {
    // add log data
    // classification : error/warn/info
    // data : text log data
    // print: True/False - whether to print it
    const message = classification + " : " + data;
    data_log.push({
        'classification': classification,
        'data': data
    });

    if (print_message) {
        console.log(message);
    }
}

// ---------------------------------------------------------------------------
export function export_to_csv(dict_list: any[], filename_prefix: string): string | undefined {
    // export to csv
    // Get current date and time for filename
    const current_time = timestamp(new Date(), ""); // Format: YYYYMMDD_HHMMSS
    const filename = filename_prefix + "_" + current_time + ".csv";

    // Check if list is empty
    if (!dict_list || dict_list.length === 0) {
        console.log("Empty dictionary list provided");
        return;
    }

    fs.mkdirSync(log_folder, { recursive: true });
    const full_path = path.join(log_folder, filename);
    fs.writeFileSync(full_path, csv_string(dict_list), "utf8");

    console.log("CSV file saved as: " + filename);
    return filename;
}

// ---------------------------------------------------------------------------
export function export_all(): void {
    // export all data
    // this is called when exiting the world from world_menu human menu

    export_to_csv(data_log, "game_log");
    export_to_csv(human_death_log, "death_log");
}
