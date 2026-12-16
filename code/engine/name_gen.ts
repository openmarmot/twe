/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 *
 * basic name generator. each ethnicity has a draw pool that is
 * shuffled once and then consumed, so a name is not repeated until
 * every name for that ethnicity has been used. civilian and polish
 * share one pool.
 */

import * as random from "../ts_compat/random.js";
import { select_names } from "../data/sqlite_data.js";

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
export function generate_names(ethnicity: string): string[] {
    const last_names = select_names(ethnicity, "last");
    const first_names = select_names(ethnicity, "first");

    const names: string[] = [];
    for (const b of first_names) {
        for (const c of last_names) {
            names.push(b + " " + c);
        }
    }

    return names;
}

// ------------------------------------------------------------------------------
export function load_data(): void {
    if (loaded == false) {
        german_names = generate_names("german");
        soviet_names = generate_names("soviet");
        polish_names = generate_names("polish");
        refill(german_draw, german_names);
        refill(soviet_draw, soviet_names);
        refill(polish_draw, polish_names);

        loaded = true;

        console.log("Name data load complete");
    } else {
        console.log("Error: name data is already loaded");
    }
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

// init
load_data();
