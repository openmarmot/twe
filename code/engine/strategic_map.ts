/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 *
 * Python imports World from engine.world and never references it. That module
 * is a separate port. This file does not import it. Calls that would have gone
 * through a World instance go through graphics_engine, the same as the Python.
 */

//import built in modules
import * as random from "../ts_compat/random.js";
import * as math from "../ts_compat/math.js";
import { SqliteError, sqlite_connect } from "../ts_compat/io.js";
import { py_float, py_is_float_field, py_list_remove, py_mark_float, py_print, py_str, py_str_num } from "../ts_compat/py_runtime.js";
import { py_int } from "../ts_compat/python_semantics.js";

//import custom packages
import * as log from "./log.js";
import * as math_2d from "./math_2d.js";
import * as world_builder from "./world_builder.js";
import { StrategicMenu } from "./strategic_menu.js";
import { MapSquare } from "./map_square.js";
import { MapObject } from "./map_object.js";
import { AIFactionStrategic } from "../ai/ai_faction_strategic.js";
import { AIBank } from "../ai/ai_bank.js";
import * as map_generator from "./map_generator.js";
import * as weather from "./weather.js";

const ASCII_LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const DIGITS = "0123456789";
// Column 0 is A. map_size 12 is A-L, which is what the original east-column
// check hardcoded. Larger maps use the next letters, up to Z.
const MAP_COLUMN_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function join_str(items: any[], as_float: boolean = false): string {
    const parts = [];
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (typeof item === "number") {
            parts.push(py_str_num(item, as_float));
        } else {
            parts.push(py_str(item));
        }
    }
    return parts.join(",");
}

function split_csv(text: any): string[] {
    // join(",") of [] is "". split(",") of that string is [""], so an empty
    // saved list has to come back as [] rather than a one-element blank.
    if (text === null || text === undefined || text === "") {
        return [];
    }
    return py_str(text).split(",");
}

function run_create(cursor: any, conn: any, create_table_sql: string): void {
    try {
        cursor.execute(create_table_sql);
        conn.commit();
    } catch (e) {
        if (e instanceof SqliteError) {
            py_print("An error occurred: " + e.message);
            // If an error occurs, rollback any changes
            conn.rollback();
        } else {
            throw e;
        }
    }
}

export class StrategicMap {

    graphics_engine: any;
    map_squares: any[];
    banks: Record<string, any>;
    strategic_ai: Record<string, any>;
    map_offset_x: number;
    map_offset_y: number;
    save_file_name: any;
    map_size: number;
    strategic_menu: any;

    constructor(graphics_engine: any) {

        this.graphics_engine = graphics_engine;

        this.map_squares = [];

        //banks {'bank name':bank object}
        this.banks = {};

        // strategic AIs
        this.strategic_ai = {};

        // map offset
        this.map_offset_x = 350;
        this.map_offset_y = 75;

        // save file name
        this.save_file_name = null;

        // map size
        this.map_size = 12;

        this.strategic_menu = new StrategicMenu(this);
    }

    advance_turn(): void {
        // have all the strategic ai take one turn and then update the map

        const ais = Object.keys(this.strategic_ai);
        for (let i = 0; i < ais.length; i++) {
            const b = this.strategic_ai[ais[i]];
            b.advance_turn();
            this.update_map_data();
        }
    }

    auto_resolve_battles(): void {

        this.update_map_data();

        for (let mi = 0; mi < this.map_squares.length; mi++) {
            const map = this.map_squares[mi];
            if (map.map_control === "contested") {
                let germans_to_remove = 0;
                let soviets_to_remove = 0;
                if (map.german_count > map.soviet_count) {
                    soviets_to_remove = map.soviet_count;
                    germans_to_remove = random.randint(0, map.german_count);
                } else if (map.soviet_count > map.german_count) {
                    germans_to_remove = map.german_count;
                    soviets_to_remove = random.randint(0, map.soviet_count);
                } else {
                    germans_to_remove = map.german_count;
                    soviets_to_remove = map.soviet_count;
                }

                const troops_to_remove = [];
                let german_removed = 0;
                let soviet_removed = 0;
                for (let bi = 0; bi < map.map_objects.length; bi++) {
                    const b = map.map_objects[bi];
                    if (!world_builder.is_map_unit(b)) {
                        continue;
                    }
                    const identity = b.world_builder_identity;
                    if (typeof identity !== "string") {
                        continue;
                    }
                    if (identity.startsWith("german") && german_removed < germans_to_remove) {
                        troops_to_remove.push(b);
                        german_removed += 1;
                    }
                    if (identity.startsWith("soviet") && soviet_removed < soviets_to_remove) {
                        troops_to_remove.push(b);
                        soviet_removed += 1;
                    }
                }

                for (let bi = 0; bi < troops_to_remove.length; bi++) {
                    const b = troops_to_remove[bi];
                    py_list_remove(map.map_objects, b);
                }

                if (german_removed !== germans_to_remove || soviet_removed !== soviets_to_remove) {
                    py_print("----");
                    py_print("troops to remove", troops_to_remove.length);
                    py_print("germans to remove", germans_to_remove);
                    py_print("german_removed", german_removed);
                    py_print("soviets to remove", soviets_to_remove);
                    py_print("soviet_removed", soviet_removed);
                    py_print("----");
                    for (let bi = 0; bi < map.map_objects.length; bi++) {
                        const b = map.map_objects[bi];
                        py_print("identity", b.world_builder_identity, "name: ", b.name);
                    }
                }
            }
        }

        this.update_map_data();
    }

    create_banks(): void {
        // create banks for a new campaign

        // -- central state banks --

        let bank = new AIBank();
        bank.name = "US Federal Reserve";
        bank.currencies_accepted = ["US Dollar"];
        bank.commodities_accepted = [];
        bank.factions_accepted = ["american"];
        bank.exchange_markup = 0;
        bank.accounts[0] = {"US Dollar": 1000000000};
        this.banks[bank.name] = bank;

        bank = new AIBank();
        bank.name = "Reichsbank";
        bank.currencies_accepted = ["German Reichsmark", "German Military Script"];
        bank.commodities_accepted = [];
        bank.factions_accepted = ["german"];
        bank.exchange_markup = 0;
        bank.accounts[0] = {"German Reichsmark": 1000000000};
        this.banks[bank.name] = bank;

        bank = new AIBank();
        bank.name = "Gosbank";
        bank.currencies_accepted = ["Soviet Ruble", "Soviet Military Script"];
        bank.commodities_accepted = [];
        bank.factions_accepted = ["soviet"];
        bank.exchange_markup = 0;
        bank.accounts[0] = {"Soviet Ruble": 1000000000};
        this.banks[bank.name] = bank;

        // -- private or semi-private banks --

        bank = new AIBank();
        bank.name = "US Savings and Loan";
        bank.currencies_accepted = ["US Dollar"];
        bank.commodities_accepted = [];
        bank.factions_accepted = ["american", "civilian"];
        bank.exchange_markup = 0;
        bank.accounts[0] = {"US Dollar": 1000000000};
        this.banks[bank.name] = bank;

        bank = new AIBank();
        bank.name = "Volksbank";
        bank.currencies_accepted = ["German Reichsmark", "German Military Script"];
        bank.commodities_accepted = [];
        bank.factions_accepted = ["german", "civilian"];
        bank.exchange_markup = 0;
        bank.accounts[0] = {"German Reichsmark": 1000000000};
        this.banks[bank.name] = bank;

        bank = new AIBank();
        bank.name = "Narodny Bank";
        bank.currencies_accepted = ["Soviet Ruble", "Soviet Military Script"];
        bank.commodities_accepted = [];
        bank.factions_accepted = ["soviet", "civilian"];
        bank.exchange_markup = 0;
        bank.accounts[0] = {"Soviet Ruble": 1000000000};
        this.banks[bank.name] = bank;

        // the swiss !
        bank = new AIBank();
        bank.name = "Alpen Kreditbank";
        bank.currencies_accepted = ["Soviet Ruble", "German Reichsmark", "US Dollar"];
        bank.commodities_accepted = [];
        bank.factions_accepted = ["german", "soviet", "civilian"];
        bank.exchange_markup = 0;
        bank.accounts[0] = {"Soviet Ruble": 1000000000, "German Reichsmark": 1000000000, "US Dollar": 1000000000};
        this.banks[bank.name] = bank;
    }

    create_map_squares(): void {
        // create the map squares and screen positions

        // get all the table names from the database
        const map_names = this.get_map_names_from_tables();
            // Determine the number of squares per row (round up if it's not a perfect square)
        const grid_size = math.ceil(math.sqrt(map_names.length));

        // Create a 2D list to hold the grid squares
        const grid = [];
        for (let y = 0; y < grid_size; y++) {
            const row = [];
            for (let x = 0; x < grid_size; x++) {
                row.push(null);
            }
            grid.push(row);
        }

        // Create grid square objects and assign them to grid positions
        for (let index = 0; index < map_names.length; index++) {
            const name = map_names[index];
            const y = index % grid_size;
            const x = Math.floor(index / grid_size);
            const spacing = 65;
            const grid_square = new MapSquare(name, [x * spacing + this.map_offset_x, y * spacing + this.map_offset_y]);
            grid[y][x] = grid_square;
        }

        // Assign neighbors (above, below, left, right)
        for (let y = 0; y < grid_size; y++) {
            for (let x = 0; x < grid_size; x++) {
                const grid_square = grid[y][x];
                if (grid_square === null) {
                    continue; // Skip empty grid spaces if map_names does not fill entire grid
                }

                // Above
                if (y > 0) {
                    grid_square.north = grid[y - 1][x];
                }
                // Below
                if (y < grid_size - 1 && grid[y + 1][x] !== null) {
                    grid_square.south = grid[y + 1][x];
                }
                // Left
                if (x > 0) {
                    grid_square.west = grid[y][x - 1];
                }
                // Right
                if (x < grid_size - 1 && grid[y][x + 1] !== null) {
                    grid_square.east = grid[y][x + 1];
                }
            }
        }

        // Flatten the grid and return the list of GridSquare objects
        const flat = [];
        for (let y = 0; y < grid.length; y++) {
            for (let x = 0; x < grid[y].length; x++) {
                const square = grid[y][x];
                if (square !== null) {
                    flat.push(square);
                }
            }
        }
        this.map_squares = flat;
    }

    create_new_save_file(): void {
        // create a new campaign save file

        // create the database
        const conn = sqlite_connect(this.save_file_name);
        const cursor = conn.cursor();

        // generate the map tables
        for (let a = 0; a < this.map_size; a++) {
            for (let b = 0; b < this.map_size; b++) {
                const table_name = "map_" + MAP_COLUMN_LETTERS[a] + py_str(b);
                // create table
                const create_table_sql = "\n                CREATE TABLE IF NOT EXISTS " + table_name + " (\n                    id INTEGER PRIMARY KEY AUTOINCREMENT,\n                    world_builder_identity TEXT,\n                    name TEXT NOT NULL,\n                    world_coords TEXT,\n                    rotation TEXT,\n                    inventory TEXT,\n                    inventory_saved INTEGER\n                );\n                ";

                run_create(cursor, conn, create_table_sql);
            }
        }

        // - create the banks table -
        let table_name = "banks";
        let create_table_sql = "\n        CREATE TABLE IF NOT EXISTS " + table_name + " (\n            id INTEGER PRIMARY KEY AUTOINCREMENT,\n            name TEXT,\n            currencies_accepted TEXT,\n            commodities_accepted TEXT,\n            bank_internal_account TEXT,\n            account_increment TEXT,\n            exchange_markup TEXT,\n            factions_accepted TEXT\n        );\n        ";

        run_create(cursor, conn, create_table_sql);

        // - create the bank_accounts table -
        table_name = "bank_accounts";
        create_table_sql = "\n        CREATE TABLE IF NOT EXISTS " + table_name + " (\n            id INTEGER PRIMARY KEY AUTOINCREMENT,\n            bank_name TEXT,\n            account_number TEXT,\n            holdings TEXT\n        );\n        ";

        run_create(cursor, conn, create_table_sql);

        // - create the strategic_ai table -
        // currency_string 'currency1:amount,currency2:amount'
        table_name = "strategic_ai";
        create_table_sql = "\n        CREATE TABLE IF NOT EXISTS " + table_name + " (\n            id INTEGER PRIMARY KEY AUTOINCREMENT,\n            faction TEXT,\n            treasury_bank_name TEXT,\n            treasury_account_number TEXT\n        );\n        ";

        run_create(cursor, conn, create_table_sql);

        // weather for each map square. older saves lack this table.
        create_table_sql = "\n        CREATE TABLE IF NOT EXISTS world_weather (\n            id INTEGER PRIMARY KEY AUTOINCREMENT,\n            map_name TEXT,\n            month TEXT,\n            temperature_c TEXT,\n            wind_direction_deg TEXT,\n            wind_speed_kmh TEXT\n        );\n        ";
        run_create(cursor, conn, create_table_sql);

        conn.close();
    }

    create_strategic_ai(): void {
        this.strategic_ai["german"] = new AIFactionStrategic(this, "german");
        this.strategic_ai["german"].treasury_bank_name = "Reichsbank";
        this.strategic_ai["german"].treasury_account_number = this.banks["Reichsbank"].create_account();

        this.strategic_ai["soviet"] = new AIFactionStrategic(this, "soviet");
        this.strategic_ai["soviet"].treasury_bank_name = "Gosbank";
        this.strategic_ai["soviet"].treasury_account_number = this.banks["Gosbank"].create_account();

        this.strategic_ai["american"] = new AIFactionStrategic(this, "american");
        this.strategic_ai["american"].treasury_bank_name = "US Federal Reserve";
        this.strategic_ai["american"].treasury_account_number = this.banks["US Federal Reserve"].create_account();

        // representing a civilian government
        this.strategic_ai["civilian"] = new AIFactionStrategic(this, "civilian");
        this.strategic_ai["civilian"].treasury_bank_name = "Alpen Kreditbank";
        this.strategic_ai["civilian"].treasury_account_number = this.banks["Alpen Kreditbank"].create_account();
    }

    generate_initial_civilians(): void {

        // regular civilians are added as part of initial map object generation

        // -- add some unique one offs --

        // big_cheese. Identity matches object_defs and map_generator.
        let coords = [random.randint(-2000, 2000), random.randint(-2000, 2000)];
        let rotation = random.randint(0, 359);
        random.choice(this.map_squares).map_objects.push(new MapObject("civilian_big_cheese", "", coords, rotation, []));

        // shovel_man
        coords = [random.randint(-2000, 2000), random.randint(-2000, 2000)];
        rotation = random.randint(0, 359);
        random.choice(this.map_squares).map_objects.push(new MapObject("civilian_shovel_man", "", coords, rotation, []));
    }

    generate_initial_map_features(): void {
        // generate map feature placement

        const west_column = [];
        const east_column = [];
        const north_row = this.map_squares.slice(0, this.map_size);
        const south_row = this.map_squares.slice(-this.map_size);

        // East is the last column for this map_size (L when map_size is 12,
        // B when map_size is 2). A hardcoded "L" leaves the list empty for
        // every other size and random.choice throws.
        const west_letter = MAP_COLUMN_LETTERS[0];
        const east_letter = MAP_COLUMN_LETTERS[this.map_size - 1];
        for (let i = 0; i < this.map_squares.length; i++) {
            const b = this.map_squares[i];
            if (b.name[0] === west_letter) {
                west_column.push(b);
            }
            if (b.name[0] === east_letter) {
                east_column.push(b);
            }
        }

        // airports
        random.choice(west_column).airport = true;
        random.choice(east_column).airport = true;
        random.choice(this.map_squares).airport = true;

        // rail yards
        random.choice(west_column).rail_yard = true;
        random.choice(east_column).rail_yard = true;
        random.choice(north_row).rail_yard = true;
        random.choice(south_row).rail_yard = true;

        // towns
        for (let _i = 0; _i < 20; _i++) {
            random.choice(this.map_squares).town = true;
        }

        // set inital map control
        // german
        for (let i = 0; i < west_column.length; i++) {
            const b = west_column[i];
            b.image_index = 2;
            b.map_control = "german";
        }
        // soviet
        for (let i = 0; i < east_column.length; i++) {
            const b = east_column[i];
            b.image_index = 1;
            b.map_control = "soviet";
        }
    }

    generate_initial_map_objects(): void {
        // generate objects for the map features

        for (let i = 0; i < this.map_squares.length; i++) {
            const map = this.map_squares[i];
            const map_areas = [];
            if (map.rail_yard) {
                map_areas.push("rail_yard");
            }
            if (map.airport) {
                map_areas.push("airport");
            }
            if (map.town) {
                map_areas.push("town");
            }

            const rolled = weather.roll_weather();
            weather.write_weather(map, rolled);
            map.weather_saved = true;
            const generated = map_generator.generate_map(map_areas, map.map_control, null, rolled);
            for (let j = 0; j < generated.length; j++) {
                map.map_objects.push(generated[j]);
            }
        }
    }

    generate_initial_units(): void {
        // generate and place the inital units for each side
        // - german -
        let squads = [];
        squads = [];
        for (let i = 0; i < 200; i++) {
            squads.push("German 1944 Rifle");
        }
        for (let i = 0; i < 25; i++) {
            squads.push("German 1944 Panzergrenadier Mech");
        }
        for (let i = 0; i < 5; i++) {
            squads.push("German 1944 Fallschirmjager");
        }
        for (let i = 0; i < 8; i++) {
            squads.push("German 1944 Volksgrenadier Storm Group");
        }
        for (let i = 0; i < 4; i++) {
            squads.push("German 1944 Volksgrenadier Fire Group");
        }
        for (let i = 0; i < 15; i++) {
            squads.push("German RSO Vehicle");
        }
        for (let i = 0; i < 14; i++) {
            squads.push("German Aufklaren Kubelwagen");
        }
        for (let i = 0; i < 50; i++) {
            squads.push("German Hetzer Squad");
        }
        this.strategic_ai["german"].set_initial_units(squads);

        // - soviet -
        squads = [];
        for (let i = 0; i < 200; i++) {
            squads.push("Soviet 1943 Rifle");
        }
        for (let i = 0; i < 5; i++) {
            squads.push("Soviet 1944 SMG");
        }
        for (let i = 0; i < 15; i++) {
            squads.push("Soviet 1944 Rifle Motorized");
        }
        for (let i = 0; i < 23; i++) {
            squads.push("Soviet T20 Armored Tractor");
        }
        for (let i = 0; i < 16; i++) {
            squads.push("Soviet PTRS-41 AT Squad");
        }
        for (let i = 0; i < 50; i++) {
            squads.push("Soviet T34-76 Model 1943");
        }
        for (let i = 0; i < 2; i++) {
            squads.push("Soviet T34-85");
        }
        this.strategic_ai["soviet"].set_initial_units(squads);

        // - american -

        // - civilian -
    }

    generate_save_filename(length: number = 8): string {
        // Characters to choose from
        const chars = ASCII_LETTERS + DIGITS;
        let random_part = "";
        for (let _i = 0; _i < length; _i++) {
            random_part += random.choice(chars);
        }

        const now = new Date();
        const pad = (n: number): string => py_str(n).padStart(2, "0");
        const timestamp = py_str(now.getFullYear()) + pad(now.getMonth() + 1) + pad(now.getDate()) + "_" + pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds());

        return "saves/save_" + timestamp + "_" + random_part + ".sqlite";
    }

    get_map_names_from_tables(): string[] {
        const connection = sqlite_connect(this.save_file_name);

        const cursor = connection.cursor();

        // SQL query to get all table names
        // This query looks at the sqlite_master table where type is 'table'
        cursor.execute("\n        SELECT name FROM sqlite_master \n        WHERE type='table' \n        AND name LIKE 'map_%';\n        ");

        const tables = cursor.fetchall();

        // remove the 'map_' prefix
        const table_names = [];
        for (let i = 0; i < tables.length; i++) {
            table_names.push(tables[i][0].split("map_").join(""));
        }

        connection.close();
        return table_names;
    }

    handle_keydown(key: any): void {
        // handle keydown events. called by graphics engine
        // these are for one off (not repeating) key presses

        this.strategic_menu.handle_input(key);
    }

    load_campaign_from_save(save_file_name: any): void {
        // load a campaign from file and initialize strategic map
        this.save_file_name = save_file_name;

        // sqlite connection
        const conn = sqlite_connect(this.save_file_name);
        const cursor = conn.cursor();

        this.create_map_squares();

        // -- load map square data --
        for (let si = 0; si < this.map_squares.length; si++) {
            const map_square = this.map_squares[si];
            const table_name = "map_" + map_square.name;

            try {
                cursor.execute("ALTER TABLE " + table_name + " ADD COLUMN inventory_saved INTEGER");
                conn.commit();
            } catch (_err) {
                // Column already exists on saves created after this change.
            }
            const select_all_sql = "SELECT * FROM " + table_name + ";";
            cursor.execute(select_all_sql);
            const rows = cursor.fetchall();

            for (let ri = 0; ri < rows.length; ri++) {
                const row = rows[ri];
                const id = row[0];
                const world_builder_identity = row[1];
                const name = row[2];
                let world_coords = row[3];
                let rotation = row[4];
                let inventory = row[5];
                void id;

                world_coords = [py_float(world_coords.split(",")[0]), py_float(world_coords.split(",")[1])];
                rotation = py_float(rotation);
                // inventory will be '' in the db when it is empty. we want it to be [] not ['']
                inventory = split_csv(inventory);

                const map_object = new MapObject(world_builder_identity, name, world_coords, rotation, inventory);
                // Saves written before this column existed have no flag.
                // Those rows are treated as unsaved so default contents return.
                map_object.inventory_saved = row.length > 6 && Number(row[6]) === 1;
                // Loaded coords and rotation went through float(), so a whole
                // value such as 100.0 saves as "100.0", not "100".
                py_mark_float(map_object, "world_coords");
                py_mark_float(map_object, "rotation");

                map_square.map_objects.push(map_object);
            }
        }

        this.update_map_data();

        this.load_world_weather(cursor, conn);

        // -- load bank data --
        this.banks = {};
        cursor.execute("SELECT * FROM banks;");
        let rows = cursor.fetchall();
        for (let ri = 0; ri < rows.length; ri++) {
            const row = rows[ri];
            const id = row[0];
            const name = row[1];
            const currencies_accepted = row[2];
            const commodities_accepted = row[3];
            const bank_internal_account = row[4];
            const account_increment = row[5];
            const exchange_markup = row[6];
            const factions_accepted = row[7];
            void id;

            const bank = new AIBank();
            bank.name = name;
            bank.currencies_accepted = split_csv(currencies_accepted);
            bank.commodities_accepted = split_csv(commodities_accepted);
            bank.factions_accepted = split_csv(factions_accepted);
            // These are read back so the next create_account() does not reuse
            // account 1 and overwrite it. Both are integers in the bank.
            bank.bank_internal_account = py_int(bank_internal_account);
            bank.account_increment = py_int(account_increment);
            bank.exchange_markup = py_float(exchange_markup);
            py_mark_float(bank, "exchange_markup");
            bank.accounts = {};
            this.banks[bank.name] = bank;
        }

        // -- load bank account data --
        cursor.execute("SELECT * FROM bank_accounts;");
        rows = cursor.fetchall();
        for (let ri = 0; ri < rows.length; ri++) {
            const row = rows[ri];
            const id = row[0];
            const bank_name = row[1];
            const account_number = row[2];
            const holdings = row[3];
            void id;
            // convert the string back to a dictionary. "" is an empty account.
            // split(",") of that would be [""], which is not a holding.
            const holdings_dict: Record<string, number> = {};
            if (holdings !== null && holdings !== undefined && holdings !== "") {
                const parts = py_str(holdings).split(",");
                for (let di = 0; di < parts.length; di++) {
                    const data = parts[di].split(":");
                    if (data[0] !== "") {
                        holdings_dict[data[0]] = py_float(data[1]);
                        py_mark_float(holdings_dict, data[0]);
                    }
                }
            }

            this.banks[bank_name].accounts[py_int(account_number)] = holdings_dict;
        }

        // -- load strategic ai data ---
        this.strategic_ai = {};
        cursor.execute("SELECT * FROM strategic_ai;");
        rows = cursor.fetchall();
        for (let ri = 0; ri < rows.length; ri++) {
            const row = rows[ri];
            const id = row[0];
            const faction = row[1];
            const treasury_bank_name = row[2];
            const treasury_account_number = row[3];
            void id;
            // convert the string back to a dictionary
            const ai = new AIFactionStrategic(this, faction);
            ai.treasury_bank_name = treasury_bank_name;
            ai.treasury_account_number = py_int(treasury_account_number);
            this.strategic_ai[faction] = ai;
        }

        conn.close();
    }

    load_world(map_square: any, spawn_faction: any): void {
        // called by strategic_menu. handles handoff from strategic map to world mode and loads a map->world

        // eventually we need to work out who was already on this map and who is attacking.
        // The list is the one world_builder.load_world handles: a single faction
        // holds the areas, or none/contested leave them unassigned on purpose.
        const defending_faction = random.choice(world_builder.CAMPAIGN_DEFENDING_FACTIONS);

        this.graphics_engine.load_world(
            spawn_faction, map_square.name, map_square.map_objects, defending_faction, map_square
        );
    }

    ensure_world_weather_table(cursor: any, conn: any): void {
        const create_table_sql = "\n        CREATE TABLE IF NOT EXISTS world_weather (\n            id INTEGER PRIMARY KEY AUTOINCREMENT,\n            map_name TEXT,\n            month TEXT,\n            temperature_c TEXT,\n            wind_direction_deg TEXT,\n            wind_speed_kmh TEXT\n        );\n        ";
        run_create(cursor, conn, create_table_sql);
    }

    load_world_weather(cursor: any, conn: any): void {
        // Older saves have no weather table. Roll once and keep going.
        this.ensure_world_weather_table(cursor, conn);
        const by_name: Record<string, any> = {};
        try {
            cursor.execute("SELECT * FROM world_weather;");
            const rows = cursor.fetchall();
            for (let ri = 0; ri < rows.length; ri++) {
                const row = rows[ri];
                by_name[row[1]] = {
                    "month": row[2],
                    "temperature_c": row[3],
                    "wind_direction_deg": row[4],
                    "wind_speed_kmh": row[5],
                };
            }
        } catch (_err) {
            // Missing table or unreadable rows: re-roll below.
        }
        for (let i = 0; i < this.map_squares.length; i++) {
            const map = this.map_squares[i];
            const stored = weather.weather_from_source(by_name[map.name]);
            if (stored === null) {
                weather.write_weather(map, weather.roll_weather());
            } else {
                weather.write_weather(map, stored);
            }
            map.weather_saved = true;
        }
    }

    save_world_weather(): void {
        const conn = sqlite_connect(this.save_file_name);
        const cursor = conn.cursor();
        this.ensure_world_weather_table(cursor, conn);
        cursor.execute("DELETE FROM world_weather;");
        conn.commit();
        const insert_sql = "\n            INSERT INTO world_weather (map_name, month, temperature_c, wind_direction_deg, wind_speed_kmh)\n            VALUES (?, ?, ?, ?, ?)\n            ";
        const rows = [];
        for (let i = 0; i < this.map_squares.length; i++) {
            const map = this.map_squares[i];
            if (map.weather_saved !== true) {
                weather.write_weather(map, weather.roll_weather());
                map.weather_saved = true;
            }
            rows.push([
                map.name,
                py_str(map.month),
                py_str(map.temperature_c),
                py_str(map.wind_direction_deg),
                py_str(map.wind_speed_kmh),
            ]);
        }
        if (rows.length > 0) {
            cursor.executemany(insert_sql, rows);
            conn.commit();
        }
        conn.close();
    }

    save_all_maps(): void {
        // save all maps to sqlite

        const conn = sqlite_connect(this.save_file_name);
        const cursor = conn.cursor();

        // iterate through each map and save map_objects to sqlite
        for (let mi = 0; mi < this.map_squares.length; mi++) {
            const map = this.map_squares[mi];

            const table_name = "map_" + map.name;
            try {
                cursor.execute("ALTER TABLE " + table_name + " ADD COLUMN inventory_saved INTEGER");
                conn.commit();
            } catch (_err) {
                // Column already exists on saves created after this change.
            }

            // clear table data first
            const delete_sql = "\n            DELETE FROM " + table_name + ";\n            ";

            cursor.execute(delete_sql);
            conn.commit();

            // build the data list from map_objects
            const data_list = [];
            for (let bi = 0; bi < map.map_objects.length; bi++) {
                const b = map.map_objects[bi];

                // string conversions
                const world_coords = join_str(b.world_coords, py_is_float_field(b, "world_coords"));
                const rotation = py_str_num(b.rotation, py_is_float_field(b, "rotation"));
                const inventory = join_str(b.inventory);
                data_list.push(
                    {
                        "world_builder_identity": b.world_builder_identity,
                        "name": b.name,
                        "world_coords": world_coords,
                        "rotation": rotation,
                        "inventory": inventory,
                        "inventory_saved": b.inventory_saved === true ? 1 : 0,
                    }
                );
            }
            if (data_list.length > 0) {
                // SQL command to insert multiple rows
                const insert_sql = "\n                INSERT INTO " + table_name + " (world_builder_identity, name, world_coords, rotation, inventory, inventory_saved)\n                VALUES (?, ?, ?, ?, ?, ?)\n                ";

                const rows = [];
                for (let i = 0; i < data_list.length; i++) {
                    const item = data_list[i];
                    rows.push([item["world_builder_identity"], item["name"], item["world_coords"],
                        item["rotation"], item["inventory"], item["inventory_saved"]]);
                }

                cursor.executemany(insert_sql, rows);
                conn.commit();
            }
        }

        conn.close();
    }

    save_and_exit_game(): void {
        // saves all maps and exits game

        // by the time you get here the world is already unloaded.

        // one more save all
        this.save_everything();

        py_print("----------------------");
        py_print("Good Bye!");

        // exit
        this.graphics_engine.quit = true;
    }

    save_banks(): void {
        // save banks and bank accounts

        const conn = sqlite_connect(this.save_file_name);
        const cursor = conn.cursor();

        // - clear the data from the tables -
        const tables_to_clear = ["banks", "bank_accounts"];
        const delete_sql = "DELETE FROM {};";

        for (let i = 0; i < tables_to_clear.length; i++) {
            const table = tables_to_clear[i];
            cursor.execute(delete_sql.replace("{}", table));
        }

        conn.commit();

        // save the banks
        const bank_names = Object.keys(this.banks);
        for (let bi = 0; bi < bank_names.length; bi++) {
            const bank = this.banks[bank_names[bi]];

            // - save the bank data -
            // data conversions. the table is all TEXT
            const data: Record<string, string> = {
                "name": bank.name,
                "currencies_accepted": join_str(bank.currencies_accepted),
                "commodities_accepted": join_str(bank.commodities_accepted),
                "bank_internal_account": py_str(bank.bank_internal_account),
                "account_increment": py_str(bank.account_increment),
                "exchange_markup": py_str_num(bank.exchange_markup, py_is_float_field(bank, "exchange_markup")),
                "factions_accepted": join_str(bank.factions_accepted),
            };

            const insert_sql = "\n            INSERT INTO banks \n            (name, currencies_accepted, commodities_accepted, bank_internal_account, account_increment, exchange_markup, factions_accepted)\n            VALUES (?, ?, ?, ?, ?, ?, ?);\n            ";

            cursor.execute(insert_sql, [
                data["name"],
                data["currencies_accepted"],
                data["commodities_accepted"],
                data["bank_internal_account"],
                data["account_increment"],
                data["exchange_markup"],
                data["factions_accepted"],
            ]);

            conn.commit();

            // - save the account data -
            const data_list = [];
            const account_numbers = Object.keys(bank.accounts);
            for (let ai = 0; ai < account_numbers.length; ai++) {
                const account_number = account_numbers[ai];
                const holdings_map = bank.accounts[account_number];
                const holding_parts = [];
                const holding_keys = Object.keys(holdings_map);
                for (let hi = 0; hi < holding_keys.length; hi++) {
                    const key = holding_keys[hi];
                    holding_parts.push(key + ":" + py_str_num(holdings_map[key], py_is_float_field(holdings_map, key)));
                }
                const holdings = holding_parts.join(",");
                data_list.push(
                    {
                        "bank_name": bank.name,
                        "account_number": py_str(account_number),
                        "holdings": holdings,
                    }
                );
            }
            if (data_list.length > 0) {
                // SQL command to insert multiple rows
                const account_insert_sql = "\n                INSERT INTO bank_accounts (bank_name, account_number, holdings)\n                VALUES (?, ?, ?)\n                ";

                const rows = [];
                for (let i = 0; i < data_list.length; i++) {
                    const item = data_list[i];
                    rows.push([item["bank_name"], item["account_number"], item["holdings"]]);
                }

                cursor.executemany(account_insert_sql, rows);
                conn.commit();
            }
        }

        conn.close();
    }

    save_everything(): void {
        // save all the campaign things
        this.save_all_maps();
        this.save_banks();
        this.save_strategic_ai();
        this.save_world_weather();
    }

    save_strategic_ai(): void {
        const conn = sqlite_connect(this.save_file_name);
        const cursor = conn.cursor();

        // - clear the data from the table -
        cursor.execute("DELETE FROM strategic_ai;");
        conn.commit();

        // save the strategic ai data
        const factions = Object.keys(this.strategic_ai);
        for (let i = 0; i < factions.length; i++) {
            const ai = this.strategic_ai[factions[i]];

            // - save the ai data -
            // data conversions. the table is all TEXT
            const data: Record<string, string> = {
                "faction": ai.faction,
                "treasury_bank_name": ai.treasury_bank_name,
                "treasury_account_number": py_str(ai.treasury_account_number),
            };

            const insert_sql = "\n            INSERT INTO strategic_ai \n            (faction, treasury_bank_name, treasury_account_number)\n            VALUES (?, ?, ?);\n            ";

            cursor.execute(insert_sql, [
                data["faction"],
                data["treasury_bank_name"],
                data["treasury_account_number"],
            ]);

            conn.commit();
        }

        conn.close();
    }

    start_new_campaign(): void {
        this.save_file_name = this.generate_save_filename();

        // create the sql database file
        this.create_new_save_file();

        this.create_map_squares();

        this.create_banks();

        this.create_strategic_ai();

        this.generate_initial_map_features();

        this.generate_initial_map_objects();

        this.generate_initial_civilians();

        // decide on and place initial troops
        this.generate_initial_units();

        this.update_map_data();

        this.save_everything();

        // load specific map player is in
    }

    unload_world(): void {
        // unload world to the correct map_square and make the transition to the strategic map

        // determine what map_square was represented by the loaded world
        let map_square = null;
        for (let i = 0; i < this.map_squares.length; i++) {
            const b = this.map_squares[i];
            if (b.name === this.graphics_engine.world.map_square_name) {
                map_square = b;
                break;
            }
        }

        if (map_square === null) {
            log.add_data("error", "strategic_map.unload_world: world.map_square_name unknown: " +
                this.graphics_engine.world.map_square_name, true);
        } else {
            // unload world objects into the map square
            world_builder.convert_world_objects_to_map_objects(this.graphics_engine.world, map_square);
            weather.write_weather(map_square, weather.weather_from_world(this.graphics_engine.world));
            map_square.weather_saved = true;

            // process objects that left the map

            // update map data everywhere
            this.update_map_data();

            this.save_everything();

            // reset strategic menus
            this.strategic_menu.change_menu("start");

            // switch to strategic mode
            this.graphics_engine.mode = 2;
        }
    }

    update(): void {
    }

    update_map_data(): void {
        // update map_square data that is map_object dependent
        // once all map objects are loaded, update the map control
        for (let i = 0; i < this.map_squares.length; i++) {
            const b = this.map_squares[i];
            b.update_map_control();
        }

        // it is important that map_control is updated on all maps before this is run
        for (let i = 0; i < this.map_squares.length; i++) {
            const b = this.map_squares[i];
            b.update_hostile_count();
        }

        // update the map features that result in letters being added to the map squares
        for (let i = 0; i < this.map_squares.length; i++) {
            const b = this.map_squares[i];
            b.update_map_features();
        }
    }
}

// Python imports math_2d and does not call it from this module.
void math_2d;
