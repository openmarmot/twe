/**
 * Read-only access to the static tables in data/game_data.ts.
 *
 * The game reads these rows from game_data.ts, the sole source of truth
 * for names, projectile_data, squad_data, and scenario_data. Nothing
 * here is Node-only.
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
