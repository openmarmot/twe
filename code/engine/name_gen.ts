/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 *
 * basic name generator. each ethnicity has a draw pool that is
 * shuffled once and then consumed, so a name is not repeated until
 * every name for that ethnicity has been used. civilian and polish
 * share one pool.
 *
 * Python loads the pools from data/data.sqlite at import time.
 * sqlite3 is not ported yet, so generate_names and load_data throw,
 * and this module does not call load_data on import. refill, take_name,
 * and get_name match the Python draw pool. Callers (or tests) fill
 * the *_names lists, then get_name refills a pool when it is empty.
 */

import * as random from "../ts_compat/random.js";
import { PyError } from "../ts_compat/python_semantics.js";

// full lists. draw pools are copied from these and consumed
export let german_names: string[] = [];
export let soviet_names: string[] = [];
export let polish_names: string[] = [];
export let german_draw: string[] = [];
export let soviet_draw: string[] = [];
export let polish_draw: string[] = [];

// whether the data is loaded
export let loaded = false;

// ------------------------------------------------------------------------------
export function generate_names(_ethnicity: string): string[] {
    throw new PyError(
        "NotImplementedError",
        "name_gen.generate_names reads data/data.sqlite. sqlite3 is not ported yet"
    );
}

// ------------------------------------------------------------------------------
export function load_data(): void {
    throw new PyError(
        "NotImplementedError",
        "name_gen.load_data reads data/data.sqlite. sqlite3 is not ported yet"
    );
}

// ------------------------------------------------------------------------------
export function refill(draw: any[], source: any[]): void {
    // fill draw with a shuffled copy of source
    for (let i = 0; i < source.length; i++) {
        draw.push(source[i]);
    }
    random.shuffle(draw);
}

// ------------------------------------------------------------------------------
export function take_name(draw: any[], source: any[]): any {
    // pop a name. when the pool is empty, start a new shuffled cycle
    if (draw.length === 0) {
        refill(draw, source);
    }
    return draw.pop();
}

// ------------------------------------------------------------------------------
export function get_name(ethnicity: string): any {
    // get a random name that is not repeated until the pool restarts
    if (ethnicity === "german") {
        return take_name(german_draw, german_names);
    } else if (ethnicity === "soviet") {
        return take_name(soviet_draw, soviet_names);
    } else if (ethnicity === "civilian" || ethnicity === "polish") {
        return take_name(polish_draw, polish_names);
    }
    return null;
}
