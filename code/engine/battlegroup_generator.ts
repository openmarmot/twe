/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 *
 * battlegroup is a list of squads
 * camo variants share the base squad's chance roll, then one is picked at random
 * categories spend a share of funds. cheap infantry is counted at a minimum
 * slot cost so leftover points cannot buy hundreds of rifle squads.
 *
 * # ref
 */

import * as random from "../ts_compat/random.js";
import { dict_get, dict_has, py_bool, py_int, py_try_int } from "../ts_compat/python_semantics.js";

// vehicles that stay at one copy when their year chance is under 50.
// a towed gun is not one of these: the chance roll already decides whether
// the battery is available, and the gun limit below caps how many are bought.
export const vehicle_squad_types = [
    "tank",
    "antitank_vehicle",
    "fire_support_vehicle",
    "recon",
    "utility",
    "air",
];

// one name of towed gun per battle, past this, is the same carriage repeated
export const towed_gun_types = [
    "towed_antitank",
    "towed_antiair",
];
export const towed_gun_limit = 2;

export const gun_squad_types = [
    "towed_antitank",
    "towed_antiair",
    "artillery",
];

// cheap infantry-like types are billed at least this much against
// their category budget so they cannot convert leftover points into
// more squads than the sim can handle
export const cheap_slot_types = [
    "infantry",
    "motorized_infantry",
    "mechanized_infantry",
    "medic",
    "mechanic",
    "sniper",
    "infantry radio",
    "mg",
    "antitank_infantry",
];

// share of battlegroup funds each category may spend
// command is a field commander and his group. the count cap below
// keeps a side to one group on a small fight and two on a larger one.
export const category_share: Record<string, number> = {
    "infantry": 0.38,
    "tanks": 0.26,
    "antitank": 0.12,
    "support_infantry": 0.05,
    "support_vehicle": 0.08,
    "artillery": 0.07,
    "other": 0.02,
    "command": 0.02,
};

// each battle multiplies a share by a factor in this range, then scales
// the shares so they still sum to the same total. command's own factor
// is 1. scaling still nudges it when the other shares change.
// the count cap already picks one group or two.
export const category_share_fuzz: Record<string, number[]> = {
    "infantry": [0.80, 1.25],
    "tanks": [0.75, 1.40],
    "antitank": [0.75, 1.40],
    "support_infantry": [0.90, 1.20],
    "support_vehicle": [0.75, 1.35],
    "artillery": [0.75, 1.40],
    "other": [0.70, 1.40],
    "command": [1.0, 1.0],
};

// extra soviet points as a percent of the german budget.
// 1944 stays around the old flat 50. 1945 is the larger red army.
export const soviet_advantage_percent: Record<number, number[]> = {
    1944: [35, 65],
    1945: [55, 85],
};

function list_has(items: any[], value: any): boolean {
    return items.indexOf(value) !== -1;
}

// ------------------------------------------------------------------------------

export function get_camo_base_name(squad_name: string): string | null {
    // Return base squad name if this is a camo variant, else None

    const marker = " camo";
    const idx = squad_name.toLowerCase().indexOf(marker);
    if (idx === -1) {
        return null;
    }
    const after = squad_name.slice(idx + marker.length);
    if (after === "" || is_digits(after)) {
        return squad_name.slice(0, idx);
    }
    return null;
}

function is_digits(text: string): boolean {
    if (text.length === 0) {
        return false;
    }
    for (let i = 0; i < text.length; i++) {
        const c = text.charCodeAt(i);
        if (c < 48 || c > 57) {
            return false;
        }
    }
    return true;
}

export function get_camo_groups(squad_data: any): Record<string, string[]> {
    // Map base squad name to a list of camo variant names

    const groups: Record<string, string[]> = {};
    for (const name of Object.keys(squad_data)) {
        const base = get_camo_base_name(name);
        if (base && dict_has(squad_data, base)) {
            if (dict_has(groups, base)) {
                groups[base].push(name);
            } else {
                groups[base] = [name];
            }
        }
    }
    return groups;
}

export function pick_camo_variant(squad_name: string, camo_groups: any): string {
    // Randomly pick the base squad or one of its camo variants

    const variants = [squad_name];
    if (dict_has(camo_groups, squad_name)) {
        for (const name of camo_groups[squad_name]) {
            variants.push(name);
        }
    }
    return random.choice(variants);
}

export function related_squad_names(squad_name: string, camo_groups: any): string[] {
    // Base squad plus its camo skins

    let base = get_camo_base_name(squad_name);
    if (base === null) {
        base = squad_name;
    }
    const names = [base];
    if (dict_has(camo_groups, base)) {
        for (const name of camo_groups[base]) {
            names.push(name);
        }
    }
    return names;
}

export function command_squad_limit(funds: number): number {
    // How many command groups one battlegroup purchase may include

    if (funds < 4000) {
        return 1;
    }
    return 2;
}

export function count_squads_of_type(battlegroup: string[], squad_data: any, unit_type: string): number {
    // How many squads of this type are already in the force

    let count = 0;
    for (const squad_name of battlegroup) {
        let info = dict_get(squad_data, squad_name, null);
        if (info === null) {
            const base = get_camo_base_name(squad_name);
            if (base !== null) {
                info = dict_get(squad_data, base, null);
            }
        }
        if (info !== null && dict_get(info, "type", null) === unit_type) {
            count += 1;
        }
    }
    return count;
}

export function count_related_squads(battlegroup: string[], squad_name: string, camo_groups: any): number {
    // How many of this squad (including camo skins) are already in the force

    const names = related_squad_names(squad_name, camo_groups);
    let count = 0;
    for (const s of battlegroup) {
        if (list_has(names, s)) {
            count += 1;
        }
    }
    return count;
}

export function min_slot_cost(funds: number): number {
    // Accounting floor for cheap squads. Smaller fights use a smaller slot.

    if (funds < 1500) {
        return 50;
    }
    return 100;
}

export function accounting_cost(unit_cost: number, unit_type: string, funds: number): number {
    // Points billed against a category budget for this squad

    if (list_has(cheap_slot_types, unit_type)) {
        const slot = min_slot_cost(funds);
        if (unit_cost < slot) {
            return slot;
        }
    }
    return unit_cost;
}

export function name_share_for_type(unit_type: string): number {
    // Max fraction of a category one squad name may consume

    if (unit_type === "command") {
        return 1;
    }
    if (list_has(gun_squad_types, unit_type)) {
        return 0.5;
    }
    if (unit_type === "tank") {
        return 0.75;
    }
    return 0.5;
}

export function category_budget_floor(cat_name: string, funds: number): number {
    // Lowest cap that still buys one squad, when the normal cap could

    if (cat_name === "support_infantry") {
        return min_slot_cost(funds);
    }
    if (cat_name === "artillery") {
        return 100;
    }
    if (cat_name === "command") {
        return 22;
    }
    return 0;
}

export function roll_category_budgets(funds_in: any): Record<string, number> {
    // Point cap for each category on this battlegroup.
    //
    // Shares are nudged, then scaled so they still sum to the normal
    // total. A category that could buy one squad at its normal share
    // keeps at least enough for that squad.

    let funds = py_try_int(funds_in, 0);
    if (funds < 0) {
        funds = 0;
    }

    const weights: Record<string, number> = {};
    for (const name of Object.keys(category_share)) {
        const share = category_share[name];
        const fuzz = dict_get(category_share_fuzz, name, [1.0, 1.0]);
        const low = fuzz[0];
        const high = fuzz[1];
        let factor = 1.0;
        if (high > low) {
            factor = random.uniform(low, high);
        }
        weights[name] = share * factor;
    }
    let total_weight = 0.0;
    for (const name of Object.keys(weights)) {
        total_weight += weights[name];
    }
    if (total_weight <= 0) {
        total_weight = 1.0;
    }

    const budgets: Record<string, number> = {};
    for (const name of Object.keys(category_share)) {
        const share = category_share[name];
        const normal = py_int(funds * share);
        let budget = py_int(funds * weights[name] / total_weight);
        const floor = category_budget_floor(name, funds);
        if (normal >= floor && budget < floor) {
            budget = floor;
        }
        budgets[name] = budget;
    }
    return budgets;
}

export function soviet_advantage_percent_range(year_in: any): number[] {
    // Low and high extra percent for the soviet side this year

    let year = py_try_int(year_in, 1944);
    if (year >= 1945) {
        return soviet_advantage_percent[1945];
    }
    return soviet_advantage_percent[1944];
}

export function roll_soviet_budget(german_budget_in: any, year: any): number {
    // Soviet points for a german budget. Rolled inside the year range.

    let german_budget = py_try_int(german_budget_in, 0);
    if (german_budget < 0) {
        german_budget = 0;
    }
    const range = soviet_advantage_percent_range(year);
    const low = range[0];
    const high = range[1];
    const soviet_low = py_int(german_budget * (100 + low) / 100);
    const soviet_high = py_int(german_budget * (100 + high) / 100);
    if (soviet_high <= soviet_low) {
        return soviet_low;
    }
    return random.randint(soviet_low, soviet_high);
}

// ------------------------------------------------------------------------------

export function create_random_battlegroup(faction: string, funds: number, squad_data: any, year: number = 1944): string[] {
    // Create random battlegroup for a faction

    // we should break this out into its own file

    const battlegroup: string[] = [];
    let cost = 0;

    const year_chance_key = "chance_" + year;

    const camo_groups = get_camo_groups(squad_data);

    // Sort faction-specific data into categories
    const squad_options_tanks: Record<string, any> = {};
    const squad_options_antitank: Record<string, any> = {};
    const squad_options_infantry: Record<string, any> = {};
    const squad_options_support_infantry: Record<string, any> = {};
    const squad_options_support_vehicle: Record<string, any> = {};
    const squad_options_artillery: Record<string, any> = {};
    const squad_options_other: Record<string, any> = {};
    const squad_options_command: Record<string, any> = {};

    for (const key of Object.keys(squad_data)) {
        const value = squad_data[key];
        const camo_base = get_camo_base_name(key);
        if (camo_base !== null && dict_has(camo_groups, camo_base)) {
            continue;
        }
        if (value["faction"] === faction) {
            const squad_chance = dict_get(value, year_chance_key, 0);
            if (random.randint(1, 100) > squad_chance) {
                continue;
            }

            if (value["type"] === "tank") {
                squad_options_tanks[key] = value;
            } else if (value["type"] === "infantry" || value["type"] === "motorized_infantry" || value["type"] === "mechanized_infantry") {
                squad_options_infantry[key] = value;
            } else if (value["type"] === "medic" || value["type"] === "mechanic" || value["type"] === "sniper" || value["type"] === "infantry radio" || value["type"] === "mg") {
                squad_options_support_infantry[key] = value;
            } else if (value["type"] === "fire_support_vehicle" || value["type"] === "towed_antiair" || value["type"] === "recon") {
                squad_options_support_vehicle[key] = value;
            } else if (value["type"] === "artillery") {
                squad_options_artillery[key] = value;
            } else if (value["type"] === "command") {
                squad_options_command[key] = value;
            } else if (value["type"] === "antitank_vehicle" || value["type"] === "antitank_infantry" || value["type"] === "towed_antitank") {
                squad_options_antitank[key] = value;
            } else {
                squad_options_other[key] = value;
            }
        }
    }

    const cat_budget = roll_category_budgets(funds);
    const cat_spent: Record<string, number> = {};
    for (const cat_name of Object.keys(category_share)) {
        cat_spent[cat_name] = 0;
    }
    const name_spent: Record<string, number> = {};

    function can_add(cat_name: string, squad_name: string, squad_info: any): boolean {
        const unit_cost = squad_info["cost"];
        const unit_type = dict_get(squad_info, "type", "");
        const unit_chance = dict_get(squad_info, year_chance_key, 0);
        const acct = accounting_cost(unit_cost, unit_type, funds);
        if (cost + unit_cost > funds) {
            return false;
        }
        if (cat_spent[cat_name] + acct > cat_budget[cat_name]) {
            return false;
        }
        const already = count_related_squads(battlegroup, squad_name, camo_groups);
        if (list_has(towed_gun_types, unit_type) && already >= towed_gun_limit) {
            return false;
        }
        if (unit_type === "command") {
            const owned = count_squads_of_type(battlegroup, squad_data, "command");
            if (owned >= command_squad_limit(funds)) {
                return false;
            }
        }
        // a scarce tank or armored vehicle is bought once. the year chance
        // already kept it out of most battles.
        if (
            unit_chance < 50
            && list_has(vehicle_squad_types, unit_type)
            && already >= 1
        ) {
            return false;
        }
        let base = squad_name;
        const camo_base = get_camo_base_name(squad_name);
        if (camo_base) {
            base = camo_base;
        }
        // half of a small bucket can be less than one squad. a mortar
        // billed at 100 cannot pass an 87-point cap, and the bucket
        // buys nothing. lift the cap to one squad when the category
        // budget can still pay that squad.
        let name_cap = py_int(cat_budget[cat_name] * name_share_for_type(unit_type));
        if (acct > name_cap && acct <= cat_budget[cat_name]) {
            name_cap = acct;
        }
        const spent = dict_get(name_spent, base, 0);
        if (spent + acct > name_cap) {
            return false;
        }
        return true;
    }

    // Define categories with their batch ranges (min, max)
    const categories: [Record<string, any>, number, number, string][] = [
        [squad_options_command, 1, 1, "command"],
        [squad_options_infantry, 3, 5, "infantry"],
        [squad_options_tanks, 1, 3, "tanks"],
        [squad_options_antitank, 0, 2, "antitank"],
        [squad_options_support_infantry, 0, 3, "support_infantry"],
        [squad_options_support_vehicle, 0, 3, "support_vehicle"],
        [squad_options_artillery, 0, 2, "artillery"],
        [squad_options_other, 0, 2, "other"],
    ];

    while (cost < funds) {
        let added = false;

        for (const row of categories) {
            const cat_dict = row[0];
            const min_num = row[1];
            const max_num = row[2];
            const cat_name = row[3];
            if (py_bool(cat_dict)) {
                const available: string[] = [];
                for (const k of Object.keys(cat_dict)) {
                    if (can_add(cat_name, k, cat_dict[k])) {
                        available.push(k);
                    }
                }
                if (available.length === 0) {
                    continue;
                }
                const random_key = random.choice(available);
                const unit_cost = cat_dict[random_key]["cost"];
                const unit_chance = dict_get(cat_dict[random_key], year_chance_key, 0);
                const unit_type = dict_get(cat_dict[random_key], "type", "");
                // buy the command groups first, before other categories spend
                // the points. the count cap and the command budget still apply.
                // scarce armored vehicles are bought one at a time.
                let batch_count: number;
                if (unit_type === "command") {
                    batch_count = command_squad_limit(funds);
                } else if (
                    unit_chance < 50
                    && list_has(vehicle_squad_types, unit_type)
                ) {
                    batch_count = 1;
                } else {
                    batch_count = random.randint(min_num, max_num);
                }
                for (let n = 0; n < batch_count; n++) {
                    if (!can_add(cat_name, random_key, cat_dict[random_key])) {
                        break;
                    }
                    const acct = accounting_cost(unit_cost, unit_type, funds);
                    cost += unit_cost;
                    cat_spent[cat_name] += acct;
                    const base = random_key;
                    name_spent[base] = dict_get(name_spent, base, 0) + acct;
                    battlegroup.push(
                        pick_camo_variant(random_key, camo_groups)
                    );
                    added = true;
                }
            }
        }

        if (!added) {
            break; // category budgets full, or nothing left that fits
        }
    }

    return battlegroup;
}
