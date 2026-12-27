/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 *
 * testing area for queries
 */

import { pathToFileURL } from "node:url";

import { py_print } from "../ts_compat/py_runtime.js";
import * as sqlite3 from "../ts_compat/tools_db.js";

// Reads projectile_data from the in-memory game_data.ts tables through
// tools_db. No sqlite file path is required.
export function main(): any {
    const conn = sqlite3.connect();

    const cursor = conn.cursor();

    cursor.execute("SELECT name,projectile_material,case_material,grain_weight,velocity,contact_effect,shrapnel_count FROM projectile_data");

    const column_names = [];
    for (let i = 0; i < cursor.description.length; i++) {
        column_names.push(cursor.description[i][0]);
    }

    const rows = cursor.fetchall();

    conn.close();

    // Convert rows to dictionary, excluding the 'id' field
    const data_dict: any = {};
    for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        const row_dict: any = {};
        for (let i = 0; i < column_names.length; i++) {
            row_dict[column_names[i]] = row[i];
        }
        const key = row_dict["name"];
        delete row_dict["name"];
        data_dict[key] = row_dict;
    }

    return data_dict;
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) {
    // Print the resulting dictionary
    py_print(main());
}
