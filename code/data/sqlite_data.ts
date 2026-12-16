/**
 * Read-only access to the static tables in data/data.sqlite.
 *
 * Python opens the database with sqlite3 at import time. This module reads
 * the same rows from game_data.ts, which test/export_game_data.py generates.
 * A browser bundle can import that module later. Nothing here is Node-only.
 *
 * Saves written by strategic_map are a different database and are not here.
 */

import { names, projectile_data, scenario_data, squad_data } from "./game_data.js";

export function select_names(ethnicity: string, name_type: string): string[] {
    // SELECT name FROM names WHERE ethnicity=? AND name_type=?
    const out: string[] = [];
    for (let i = 0; i < names.length; i++) {
        const row = names[i];
        if (row.ethnicity === ethnicity && row.name_type === name_type) {
            out.push(row.name);
        }
    }
    return out;
}

export function select_projectile_rows(): Record<string, any>[] {
    // SELECT * FROM projectile_data, id column dropped, row order preserved
    return projectile_data;
}

export function select_squad_rows(): Record<string, any>[] {
    return squad_data;
}

export function select_scenario_rows(): Record<string, any>[] {
    return scenario_data;
}
