/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * this class contains code for the world in game menu
 * instantiated by the world class
 *
 * this should mostly call methods from other classes. I don't want
 * a lot of game logic here
 */

// import built in modules
import * as random from "../ts_compat/random.js";
import { copy } from "../ts_compat/copy.js";

// import custom packages
import * as world_builder from "./world_builder.js";
import * as math_2d from "./math_2d.js";
import * as world_radio from "./world_radio.js";
import * as log from "./log.js";
import * as self_debug_world from "./self_debug_world.js";
import { VehicleCrewAction } from "../ai/ai_human_vehicle_crew_action.js";
import { dict_has, py_bool, py_floordiv, py_int, py_round_int } from "../ts_compat/python_semantics.js";
import { py_float_str, py_is_float_field, py_mapping_get, py_print, py_str, py_str_num, py_str_round } from "../ts_compat/py_runtime.js";

void world_radio;

// global variables

function py_stat(ai: any, field: string, digits: number): string {
    // str(round(field, digits)). The field starts as an int and becomes a
    // float only after a float operation records that on the object.
    return py_str_round(ai[field], digits, py_is_float_field(ai, field));
}

function py_isdigit(value: any): boolean {
    return typeof value === "string" && value.length > 0 && /^\d+$/u.test(value);
}

function py_contains(seq: any[], item: any): boolean {
    return seq.indexOf(item) !== -1;
}


export class World_Menu {
    // in game menu

    world: any;
    selected_object: any;
    active_menu: any;
    menu_state: any;
    time_since_input: number;
    max_menu_idle_time: number;
    max_menu_distance: number;
    current_page: number;
    storage_menu_selection: any;
    reload_menu_vehicle: any;
    reload_menu_turret: any;
    reload_menu_options: any[];
    text_queue: any[];
    death_respawn_choices: any[];

    // ---------------------------------------------------------------------------
    constructor(World: any) {
        // called/created by world.__init__

        this.world = World;
        this.selected_object = null;
        this.active_menu = "none"; // which menu type (debug/weapon/vehicle/etc)
        this.menu_state = "none"; // where you are in the menu

        // variables that handle when a menu should be cleared from the screen
        this.time_since_input = 0;
        this.max_menu_idle_time = (
            25 // how long a menu should be up before its closed/cleared
        );

        // max distance at which you can select something (open a context menu)
        this.max_menu_distance = 90;

        // used for multiple page layouts
        this.current_page = 0;

        // used by storage menu
        this.storage_menu_selection = null;

        // used by vehicle reload menu (ammo type selection)
        this.reload_menu_vehicle = null;
        this.reload_menu_turret = null;
        this.reload_menu_options = [];

        this.text_queue = [];
    }

    // ---------------------------------------------------------------------------
    handle_input(key: any): void {
        // called by graphics_2d_pygame when there is a suitable key press
        // key is a string corresponding to the actual key being pressed

        // reset timer
        this.time_since_input = 0;

        // '~' is used to activate/deactivate the debug menu
        if (key === "tilde") {
            if (this.active_menu === "debug") {
                this.deactivate_menu();
            } else {
                if (this.active_menu !== "death") {
                    this.deactivate_menu();
                    this.active_menu = "debug";
                }
            }
        } else if (key === "esc") {
            // exit any active menu
            if (this.active_menu !== "death") {
                this.deactivate_menu();
            }
        }

        if (this.active_menu === "vehicle") {
            this.vehicle_menu(key);
        } else if (this.active_menu === "debug") {
            this.debug_menu(key);
        } else if (this.active_menu === "gun") {
            this.gun_menu(key);
        } else if (this.active_menu === "storage") {
            this.storage_menu(key);
        } else if (this.active_menu === "generic") {
            this.generic_item_menu(key);
        } else if (this.active_menu === "human") {
            this.human_menu(key);
        } else if (this.active_menu === "airplane") {
            // defined in the Python call and nowhere else. missing method.
            (this as any).airplane_menu(key);
        } else if (this.active_menu === "death") {
            this.death_menu(key);
        } else if (this.active_menu === "consumable") {
            this.consumable_menu(key);
        } else if (this.active_menu === "fuel") {
            this.fuel_menu(key);
        } else if (this.active_menu === "change_vehicle_role") {
            this.change_vehicle_role_menu(key);
        } else if (this.active_menu === "coffee_grinder") {
            this.coffee_grinder_menu(key);
        } else if (this.active_menu === "squad") {
            this.squad_menu(key);
        } else if (this.active_menu === "eat_drink") {
            this.eat_drink_menu(key);
        } else if (this.active_menu === "first_aid") {
            this.first_aid_menu(key);
        } else if (this.active_menu === "engine_menu") {
            this.engine_menu(key);
        } else if (this.active_menu === "radio_menu") {
            this.radio_menu(key);
        } else if (this.active_menu === "exit_world") {
            this.exit_world_menu(key);
        } else if (this.active_menu === "hit_marker") {
            this.hit_marker_menu(key);
        } else if (this.active_menu === "vehicle_reload") {
            this.vehicle_reload_menu(key);
        } else if (this.active_menu === "trade") {
            this.trade_menu(key);
        } else {
            if (this.active_menu !== "none") {
                py_print("Error : active menu not recognized ", this.active_menu);
            }
        }
    }

    // ---------------------------------------------------------------------------
    activate_menu(SELECTED_OBJECT: any): void {
        // takes in a object that was mouse clicked on and returns a appropriate context menu

        if (SELECTED_OBJECT === null) {
            log.add_data(
                "error", "world_menu.activate_menu SELECTED_OBJECT is None", true
            );
            return;
        }

        this.time_since_input = 0;

        // this is necessary to prevent the player from accidentally exiting the death menu
        if (this.active_menu !== "death" && this.active_menu !== "start") {
            // clear any current menu
            this.deactivate_menu();

            this.selected_object = SELECTED_OBJECT;
            if (SELECTED_OBJECT.name === "coffee_grinder") {
                this.active_menu = "coffee_grinder";
                this.coffee_grinder_menu(null);
            } else if (SELECTED_OBJECT.is_vehicle) {
                this.active_menu = "vehicle";
                this.vehicle_menu(null);
            } else if (SELECTED_OBJECT.is_gun || SELECTED_OBJECT.is_handheld_antitank) {
                this.active_menu = "gun";
                this.gun_menu(null);
            } else if (SELECTED_OBJECT.is_container) {
                this.active_menu = "storage";
                this.current_page = 0;
                this.storage_menu_selection = null;
                this.storage_menu(null);
            } else if (SELECTED_OBJECT.is_human) {
                this.active_menu = "human";
                this.human_menu(null);
            } else if (SELECTED_OBJECT.is_airplane) {
                this.active_menu = "vehicle";
                this.vehicle_menu(null);
            } else if (SELECTED_OBJECT.is_consumable) {
                this.active_menu = "consumable";
                this.consumable_menu(null);
            } else if (SELECTED_OBJECT.is_radio) {
                this.active_menu = "radio_menu";
                this.radio_menu(null);
            } else if (SELECTED_OBJECT.is_hit_marker) {
                this.active_menu = "hit_marker";
                this.hit_marker_menu(null);
            } else {
                py_print("warn - generic menu activated");
                this.active_menu = "generic";
                this.generic_item_menu(null);
            }
        }
    }

    // ---------------------------------------------------------------------------
    change_menu(menu_name: any): void {
        // change the menu to the specified menu
        this.menu_state = "none";
        // clear this just in case as it is rather inconsistently done
        this.text_queue = [];
        this.active_menu = menu_name;
        this.handle_input(null);
    }

    // ---------------------------------------------------------------------------
    change_vehicle_role_menu(key: any): void {
        this.text_queue = [];
        this.text_queue.push("-- Change Vehicle Role --");
        const currentRole = this.world.player.ai.memory["task_vehicle_crew"]["vehicle_role"];
        if (currentRole === null) {
            log.add_data(
                "error", "world_menu.change_vehicle_role: current role is None", true
            );
            return;
        }

        const vehicle = currentRole.vehicle;
        this.text_queue.push("Vehicle : " + this.selected_object.name);
        this.text_queue.push("Current Role : " + currentRole.role_name);

        // i am highly amused that this works
        let role_key = 1;
        for (let i = 0; i < vehicle.ai.vehicle_crew.length; i++) {
            const role = vehicle.ai.vehicle_crew[i];
            if (role_key < 10) {
                if (role !== currentRole) {
                    this.text_queue.push(py_str(role_key) + " - " + role.role_name);
                    if (key === py_str(role_key)) {
                        this.world.player.ai.player_vehicle_role_change(role);
                        this.deactivate_menu();
                        return;
                    }
                    role_key += 1;
                }
            }
        }
    }

    // ---------------------------------------------------------------------------
    coffee_grinder_menu(key: any): void {
        this.text_queue.push("-- Coffee Grinder Menu --");

        let beans = null;
        let grounds = null;
        for (let i = 0; i < this.world.player.ai.inventory.length; i++) {
            const b = this.world.player.ai.inventory[i];
            if (b.name === "coffee_beans") {
                if (beans !== null) {
                    py_print("!!Warning multi-bean-verse detected!!");
                }
                beans = b;
            }
            if (b.name === "ground_coffee") {
                grounds = b;
            }
        }

        if (grounds !== null) {
            this.text_queue.push("Ground Coffee weight: " + py_str(grounds.weight));
        }
        if (beans === null) {
            this.text_queue.push("I will need to get some coffee beans first..");
        } else {
            this.text_queue.push("Beans.. volume? : " + py_str(beans.volume));
            this.text_queue.push("Beans.. weight? : " + py_str(beans.weight));

            this.text_queue.push("1 - Grind Beans");
            this.text_queue.push("4 - Exit");

            if (key === "1") {
                const result = this.selected_object.ai.grind(beans);
                if (result !== null) {
                    this.world.player.add_inventory(result);
                    this.world.player.remove_inventory(beans);
                }
                this.coffee_grinder_menu(null);
            } else if (key === "2") {
                // pass
            } else if (key === "3") {
                // pass
            } else if (key === "4") {
                this.deactivate_menu();
            }
        }
    }

    // ---------------------------------------------------------------------------
    consumable_menu(key: any): void {
        const distance = math_2d.get_distance(
            this.world.player.world_coords, this.selected_object.world_coords
        );
        if (this.menu_state === "none") {
            this.text_queue.push("-- " + this.selected_object.name + " --");
            if (py_bool(this.selected_object.description)) {
                this.text_queue.push(this.selected_object.description);
            }
            if (this.world.debug_mode === true) {
                const d = math_2d.get_distance(
                    this.world.player.world_coords, this.selected_object.world_coords
                );
                this.text_queue.push("Distance: " + py_float_str(d));
            }

            if (distance < this.max_menu_distance) {
                this.text_queue.push("1 - Eat");
                this.text_queue.push("2 - Pick up");
                this.menu_state = "base";
            }
        }
        if (this.menu_state === "base") {
            if (key === "1") {
                this.world.player.ai.pickup_object(this.selected_object);
                this.world.player.ai.eat(this.selected_object);
                this.deactivate_menu();
            } else if (key === "2") {
                this.world.player.ai.pickup_object(this.selected_object);
                this.deactivate_menu();
            }
        }
    }

    // ---------------------------------------------------------------------------
    activate_vehicle_reload_menu(vehicle: any, turret: any): void {
        // open ammo type selection menu for vehicle gun reload
        // called by ai_human.handle_player_reload
        // shows primary and coax options when those weapons need/can reload
        if (this.active_menu === "death") {
            return;
        }

        this.deactivate_menu();
        this.reload_menu_vehicle = vehicle;
        this.reload_menu_turret = turret;
        this.reload_menu_options = [];
        this.active_menu = "vehicle_reload";
        this.menu_state = "none";
        this.time_since_input = 0;
        this.vehicle_reload_menu(null);
    }

    // ---------------------------------------------------------------------------
    append_wallet_lines(wallet: any): void {
        // append wallet contents to the current text_queue
        if (!py_bool(wallet)) {
            this.text_queue.push("(none)");
            return;
        }
        const names = Object.keys(wallet);
        for (let i = 0; i < names.length; i++) {
            const currency_name = names[i];
            const currency_amount = wallet[currency_name];
            this.text_queue.push(currency_name + ": " + py_str(currency_amount));
        }
    }

    // ---------------------------------------------------------------------------
    deactivate_menu(...extra: any[]): void {
        if (extra.length > 0) {
            throw new TypeError(
                "World_Menu.deactivate_menu() takes 1 positional argument but "
                + py_str(1 + extra.length)
                + " were given"
            );
        }
        this.selected_object = null;
        this.active_menu = "none";
        this.menu_state = "none";
        this.text_queue = [];
        this.reload_menu_vehicle = null;
        this.reload_menu_turret = null;
        this.reload_menu_options = [];
    }

    // ---------------------------------------------------------------------------
    death_menu(key: any): void {
        // menu options for when player dies
        if (this.menu_state === "none") {
            this.world.is_paused = true;
            this.text_queue = [];
            this.text_queue.push("You Died");
            this.text_queue.push("Collision Log:");
            for (let i = 0; i < this.world.player.ai.collision_log.length; i++) {
                this.text_queue.push(this.world.player.ai.collision_log[i]);
            }

            const faction = this.world.player.ai.squad.faction;
            const in_vehicle_candidates = [];
            const not_in_vehicle_candidates = [];

            const squads = this.world.tactical_ai[faction].squads;
            for (let s = 0; s < squads.length; s++) {
                const squad = squads[s];
                for (let m = 0; m < squad.members.length; m++) {
                    const member = squad.members[m];
                    if (member.is_player) {
                        continue;
                    }
                    if (member.ai.in_vehicle()) {
                        in_vehicle_candidates.push(member);
                    } else {
                        not_in_vehicle_candidates.push(member);
                    }
                }
            }

            random.shuffle(in_vehicle_candidates);
            random.shuffle(not_in_vehicle_candidates);

            const max_choices = 8;
            const half_choices = py_floordiv(max_choices, 2);

            const vehicle_count = Math.min(half_choices, in_vehicle_candidates.length);
            const foot_count = Math.min(half_choices, not_in_vehicle_candidates.length);

            const total_available = vehicle_count + foot_count;
            if (total_available === 0) {
                this.text_queue.push("! No more humans left on your team");
                this.menu_state = "no_respawns";
                return;
            }

            this.menu_state = "select_respawn";
            this.death_respawn_choices = [];

            let selection_key = 1;
            for (let i = 0; i < vehicle_count; i++) {
                if (selection_key > max_choices) {
                    break;
                }
                const bot = in_vehicle_candidates[i];
                const vehicle_role = bot.ai.memory["task_vehicle_crew"]["vehicle_role"];
                const display_text = py_str(selection_key) + " - " + bot.name + " | " + vehicle_role.vehicle.name + " | " + vehicle_role.role_name;
                this.text_queue.push(display_text);
                this.death_respawn_choices.push(bot);
                selection_key += 1;
            }

            for (let i = 0; i < foot_count; i++) {
                if (selection_key > max_choices) {
                    break;
                }
                const bot = not_in_vehicle_candidates[i];
                const display_text = py_str(selection_key) + " - " + bot.name + " | on foot";
                this.text_queue.push(display_text);
                this.death_respawn_choices.push(bot);
                selection_key += 1;
            }
        }

        if (this.menu_state === "select_respawn") {
            if (key !== null && py_isdigit(key)) {
                const index = py_int(key) - 1;
                if (0 <= index && index < this.death_respawn_choices.length) {
                    const selected_bot = this.death_respawn_choices[index];
                    const old_player = this.world.player;
                    old_player.is_player = false;

                    this.world.player = selected_bot;
                    this.world.player.is_player = true;

                    if (this.world.player.ai.in_vehicle()) {
                        this.world.player.ai.memory["current_task"] = "task_vehicle_crew";
                    } else {
                        this.world.player.ai.memory["current_task"] = "task_player_control";
                    }

                    py_print("You are now " + this.world.player.name);
                    this.world.is_paused = false;
                    this.deactivate_menu();
                    return;
                }
            }
        }
    }

    // ---------------------------------------------------------------------------
    debug_menu(key: any): void {
        const spawn_at = (dx: number, dy: number, kind: string): any => {
            return world_builder.spawn_object(
                this.world,
                [
                    this.world.player.world_coords[0] + dx,
                    this.world.player.world_coords[1] + dy,
                ],
                kind,
                true,
            );
        };

        if (this.menu_state === "none") {
            // eventually 'spawn' should get its own submenu
            this.text_queue = [];
            this.text_queue.push("--Debug Menu (~ to exit) --");
            this.text_queue.push("1 - vehicle debug menu  ");
            this.text_queue.push("2 - toggle debug mode");
            this.text_queue.push("3 - spawn menu");
            this.text_queue.push("4 - send test radio messages");
            this.text_queue.push("5 - start self debug");
            this.text_queue.push("6 - toggle_hit_markers");
            this.text_queue.push("7 - kill all humans except for the player");
            this.text_queue.push("8 - print squad info");
            this.text_queue.push(
                "9 - toggle after action report (AAR) mode (auto screenshots)"
            );

            if (key === "1") {
                if (this.world.player.ai.in_vehicle()) {
                    this.menu_state = "vehicle_debug";
                    key = null;
                }
            } else if (key === "2") {
                this.world.debug_mode = !this.world.debug_mode;
                return;
            } else if (key === "3") {
                this.menu_state = "spawn";
                key = null;
            } else if (key === "4") {
                const ais = Object.keys(this.world.tactical_ai);
                for (let i = 0; i < ais.length; i++) {
                    this.world.tactical_ai[ais[i]].send_radio_comms_check();
                }
                log.add_data(
                    "info", "comms check sent on all tactical_ai channels", true
                );

            } else if (key === "5") {
                self_debug_world.start(this.world);
            } else if (key === "6") {
                this.world.toggle_hit_markers();
                return;
            } else if (key === "7") {
                this.world.kill_all_nonplayer_humans();
                return;
            } else if (key === "8") {
                const tacticals = Object.keys(this.world.tactical_ai);
                for (let t = 0; t < tacticals.length; t++) {
                    const tactical = this.world.tactical_ai[tacticals[t]];
                    py_print("============" + tactical.faction + "============");
                    for (let s = 0; s < tactical.squads.length; s++) {
                        const squad = tactical.squads[s];
                        py_print("----Squad: " + squad.name + "----");
                        py_print("radio contact: " + py_str(squad.radio_contact));
                        py_print(
                            "radio recieve queue length: " + py_str(squad.radio_receive_queue.length)
                        );
                        py_print("radio send queue length: " + py_str(squad.radio_send_queue.length));
                        py_print("members: " + py_str(squad.members.length));

                        py_print("---------------------");
                    }
                }
            } else if (key === "9") {
                this.world.aar_mode_enabled = !this.world.aar_mode_enabled;
                log.add_data(
                    "info",
                    "After Action Report mode : " + py_str(this.world.aar_mode_enabled),
                    true,
                );
            }
        }

        if (this.menu_state === "vehicle_debug") {
            if (this.world.player.ai.in_vehicle() === false) {
                this.menu_state = "none";
                return;
            }

            const vehicle = this.world.player.ai.memory["task_vehicle_crew"][
                "vehicle_role"
            ].vehicle;

            this.text_queue = [];
            this.text_queue.push("--Debug -> Vehicle Debug Menu --");
            this.text_queue.push("1 - empty fuel tanks");

            if (key === "1") {
                for (let i = 0; i < vehicle.ai.fuel_tanks.length; i++) {
                    const tank = vehicle.ai.fuel_tanks[i];
                    if (py_bool(tank.ai.inventory)) {
                        tank.ai.inventory = [];
                    }
                }
            }
        }

        if (this.menu_state === "spawn") {
            this.text_queue = [];
            this.text_queue.push("--Debug -> Spawn Menu --");
            this.text_queue.push("1 - Vehicles ");
            this.text_queue.push("2 - Weapons ");
            this.text_queue.push("3 - Squads (disabled) ");
            this.text_queue.push("4 - Misc");
            this.text_queue.push("5 - Buildings");
            this.text_queue.push("6 - Fields");
            this.text_queue.push("7 - Ground");

            if (key === "1") {
                this.menu_state = "spawn_vehicles";
                key = null;
            } else if (key === "2") {
                this.menu_state = "spawn_weapons";
                key = null;
            } else if (key === "3") {
                // pass
            } else if (key === "4") {
                this.menu_state = "spawn_misc";
                key = null;
            } else if (key === "5") {
                this.menu_state = "spawn_buildings";
                key = null;
            } else if (key === "6") {
                this.menu_state = "spawn_fields";
                key = null;
            } else if (key === "7") {
                this.menu_state = "spawn_ground";
                key = null;
            }
        }
        if (this.menu_state === "spawn_ground") {
            this.text_queue = [];
            this.text_queue.push("--Debug -> Spawn Menu -> Ground --");
            this.text_queue.push("1 - forest_floor");
            this.text_queue.push("2 - forest_duff");
            this.text_queue.push("3 - meadow_patch");
            this.text_queue.push("4 - grass_tuft");
            this.text_queue.push("5 - low_scrub");
            if (key === "1") {
                spawn_at(80, 0, "forest_floor");
            } else if (key === "2") {
                spawn_at(80, 0, "forest_duff");
            } else if (key === "3") {
                spawn_at(80, 0, "meadow_patch");
            } else if (key === "4") {
                spawn_at(40, 0, "grass_tuft");
            } else if (key === "5") {
                spawn_at(40, 0, "low_scrub");
            }
        }
        if (this.menu_state === "spawn_fields") {
            this.text_queue = [];
            this.text_queue.push("--Debug -> Spawn Menu -> Fields --");
            this.text_queue.push("1 - field_plowed");
            this.text_queue.push("2 - field_stubble");
            this.text_queue.push("3 - field_pasture");
            this.text_queue.push("4 - wooden_fence");
            this.text_queue.push("5 - haystack");
            if (key === "1") {
                spawn_at(80, 0, "field_plowed");
            } else if (key === "2") {
                spawn_at(80, 0, "field_stubble");
            } else if (key === "3") {
                spawn_at(80, 0, "field_pasture");
            } else if (key === "4") {
                spawn_at(50, 0, "wooden_fence");
            } else if (key === "5") {
                spawn_at(40, 0, "haystack");
            }
        }
        if (this.menu_state === "spawn_buildings") {
            this.text_queue = [];
            this.text_queue.push("--Debug -> Spawn Menu -> Buildings --");
            this.text_queue.push("1 - wooden_cottage");
            this.text_queue.push("2 - village_house");
            this.text_queue.push("3 - barn");
            this.text_queue.push("4 - townhouse_l");
            this.text_queue.push("5 - village_church");
            this.text_queue.push("6 - ruined_house");
            this.text_queue.push("7 - hangar");
            this.text_queue.push("8 - factory_hall");
            this.text_queue.push("9 - machine_shop");
            this.text_queue.push("0 - freight_depot");
            this.text_queue.push("a - grain_mill");
            this.text_queue.push("b - ruined_factory");
            if (key === "1") {
                spawn_at(80, 0, "wooden_cottage");
            } else if (key === "2") {
                spawn_at(90, 0, "village_house");
            } else if (key === "3") {
                spawn_at(110, 0, "barn");
            } else if (key === "4") {
                spawn_at(110, 0, "townhouse_l");
            } else if (key === "5") {
                spawn_at(130, 0, "village_church");
            } else if (key === "6") {
                spawn_at(90, 0, "ruined_house");
            } else if (key === "7") {
                spawn_at(160, 0, "hangar");
            } else if (key === "8") {
                spawn_at(200, 0, "factory_hall");
            } else if (key === "9") {
                spawn_at(160, 0, "machine_shop");
            } else if (key === "0") {
                spawn_at(180, 0, "freight_depot");
            } else if (key === "a") {
                spawn_at(170, 0, "grain_mill");
            } else if (key === "b") {
                spawn_at(180, 0, "ruined_factory");
            }
        }
        if (this.menu_state === "spawn_vehicles") {
            this.text_queue = [];
            this.text_queue.push("--Debug -> Spawn Menu -> Vehicles --");
            this.text_queue.push("0 - german_stug_iii_ausf_g");
            this.text_queue.push("1 - german_8cm_mortar");
            this.text_queue.push("2 - german_smg42");
            this.text_queue.push("3 - soviet_ba_64");
            this.text_queue.push("4 - german_panzer_iv_ausf_j");
            this.text_queue.push("5 - german_sd_kfz_234/1");
            this.text_queue.push("6 - T20 armored tractor");
            this.text_queue.push("7 - german_rso_pak");
            this.text_queue.push("8 - t34-76 model 1943");
            this.text_queue.push("9 - t34-85");
            this.text_queue.push("i - IS-2");
            this.text_queue.push("j - german_jagdpanzer_iv");
            this.text_queue.push("k - german_jagdpanzer_iv_late");
            this.text_queue.push("l - german_sd_kfz_251/21");
            this.text_queue.push("m - german_sd_kfz_251/21 15mm");
            this.text_queue.push("n - SU-76");
            this.text_queue.push("o - german_mg151_ground");
            this.text_queue.push("p - german_ig_18");
            if (key === "0") {
                spawn_at(50, 0, "german_stug_iii_ausf_g");
            } else if (key === "1") {
                spawn_at(50, 0, "german_8cm_mortar");
            } else if (key === "2") {
                spawn_at(0, 0, "german_smg42");
            } else if (key === "3") {
                spawn_at(50, 0, "soviet_ba_64");
            } else if (key === "4") {
                spawn_at(50, 0, "german_panzer_iv_ausf_j");
            } else if (key === "5") {
                spawn_at(50, 0, "german_sd_kfz_234/1");
            } else if (key === "6") {
                spawn_at(50, 0, "soviet_t20");
            } else if (key === "7") {
                spawn_at(50, 0, "german_rso_pak");
            } else if (key === "8") {
                spawn_at(50, 0, "soviet_t34_76_model_1943");
            } else if (key === "9") {
                spawn_at(50, 0, "soviet_t34_85");
            } else if (key === "i") {
                spawn_at(50, 0, "soviet_is_2");
            } else if (key === "j") {
                spawn_at(50, 0, "german_jagdpanzer_iv");
            } else if (key === "k") {
                spawn_at(50, 0, "german_jagdpanzer_iv_late");
            } else if (key === "l") {
                spawn_at(50, 0, "german_sd_kfz_251/21");
            } else if (key === "m") {
                spawn_at(50, 0, "german_sd_kfz_251/21_15");
            } else if (key === "n") {
                spawn_at(50, 0, "soviet_su_76");
            } else if (key === "o") {
                spawn_at(50, 0, "german_mg151_ground");
            } else if (key === "p") {
                spawn_at(50, 0, "german_ig_18");
            }
        }
        if (this.menu_state === "spawn_weapons") {
            this.text_queue = [];
            this.text_queue.push("--Debug -> Spawn Menu -> Weapons --");
            this.text_queue.push("1 - kampfpistole ");
            this.text_queue.push("2 - Panzerschreck");
            this.text_queue.push("3 - Panzerfaust 60 ");
            this.text_queue.push("4 - molotov");
            this.text_queue.push("5 - MG42");
            this.text_queue.push("6 - ptrs-41");
            this.text_queue.push("7 - rpg43");
            if (key === "1") {
                spawn_at(50, 0, "kampfpistole");
                spawn_at(50, 0, "kampfpistole_magazine");
                spawn_at(50, 0, "kampfpistole_magazine");
            } else if (key === "2") {
                spawn_at(50, 0, "panzerschreck");
                spawn_at(50, 0, "panzerschreck_magazine");
                spawn_at(50, 0, "panzerschreck_magazine");
                spawn_at(50, 0, "panzerschreck_magazine");
            } else if (key === "3") {
                spawn_at(50, 0, "panzerfaust_60");
            } else if (key === "4") {
                spawn_at(50, 0, "molotov_cocktail");
            } else if (key === "5") {
                spawn_at(50, 0, "mg42");
                spawn_at(50, 0, "mg34_belt");
                spawn_at(50, 0, "mg34_belt");
                spawn_at(50, 0, "mg34_belt");
            } else if (key === "6") {
                spawn_at(50, 0, "ptrs_41");
            } else if (key === "7") {
                spawn_at(50, 0, "rpg43");
            }
        }

        if (this.menu_state === "spawn_squads") {
            this.text_queue = [];
            this.text_queue.push("--Debug -> Spawn Menu -> Squads --");
            this.text_queue.push("1 - German 1944 Rifle  ");
            this.text_queue.push("2 - German 1944 VG Storm Group ");
            this.text_queue.push("3 - Soviet 1944 Rifle");
            this.text_queue.push("4 - Soviet 1944 Submachine Gun");
            if (key === "1") {
                py_print("this needs a rewrite");
            } else if (key === "2") {
                py_print("this needs a rewrite");
            } else if (key === "3") {
                py_print("this needs a rewrite");
            } else if (key === "4") {
                py_print("this needs a rewrite");
            }
        }
        if (this.menu_state === "spawn_misc") {
            this.text_queue = [];
            this.text_queue.push("--Debug -> Spawn Menu -> Misc --");
            this.text_queue.push("1 - dani");
            this.text_queue.push("2 - Feldfunk radio and charger ");
            this.text_queue.push("3 - trees");
            this.text_queue.push("4 - Pickle Jar");
            this.text_queue.push("5 - vodka ");
            this.text_queue.push("6 - hangar");
            this.text_queue.push("7 - concrete runway");
            this.text_queue.push("8 - german_fuel_can");
            this.text_queue.push("9 - grid 50 foot");

            if (key === "1") {
                spawn_at(40, 0, "dani");
            } else if (key === "2") {
                spawn_at(40, 0, "radio_feldfu_b");
                spawn_at(60, 0, "feldfunk_battery_charger");
            } else if (key === "3") {
                this.menu_state = "spawn_trees";
                key = null;
            } else if (key === "4") {
                spawn_at(40, 0, "pickle_jar");
            } else if (key === "5") {
                spawn_at(40, 0, "vodka");
            } else if (key === "6") {
                spawn_at(40, 0, "hangar");
            } else if (key === "7") {
                const count = 30;
                const rotation = 270;
                const coords = math_2d.get_column_coords(
                    this.world.player.world_coords, 80, count, rotation, 2
                );
                for (let n = 0; n < count; n++) {
                    const temp = world_builder.spawn_object(
                        this.world, coords.pop(), "concrete_square", true
                    );
                    temp.rotation_angle = random.choice([0, 90, 180, 270]);
                }
            } else if (key === "8") {
                const temp = spawn_at(40, 0, "german_fuel_can");
                temp.rotation_angle = 0;
            } else if (key === "9") {
                const temp = spawn_at(0, 0, "grid_50_foot");
                temp.rotation_angle = 0;
            }
        }
        if (this.menu_state === "spawn_trees") {
            this.text_queue = [];
            this.text_queue.push("--Debug -> Spawn Menu -> Trees --");
            this.text_queue.push("1 - pinus_sylvestris");
            this.text_queue.push("2 - betula_pendula");
            this.text_queue.push("3 - picea_abies");
            this.text_queue.push("4 - quercus_robur");
            this.text_queue.push("5 - populus_tremula");
            this.text_queue.push("6 - quercus_robur_dead");
            this.text_queue.push("7 - pinus_sylvestris_dead");
            this.text_queue.push("8 - abies_alba");

            if (key === "1") {
                spawn_at(40, 0, "pinus_sylvestris");
            } else if (key === "2") {
                spawn_at(40, 0, "betula_pendula");
            } else if (key === "3") {
                spawn_at(40, 0, "picea_abies");
            } else if (key === "4") {
                spawn_at(40, 0, "quercus_robur");
            } else if (key === "5") {
                spawn_at(40, 0, "populus_tremula");
            } else if (key === "6") {
                spawn_at(40, 0, "quercus_robur_dead");
            } else if (key === "7") {
                spawn_at(40, 0, "pinus_sylvestris_dead");
            } else if (key === "8") {
                spawn_at(40, 0, "abies_alba");
            }
        }
    }

    // ---------------------------------------------------------------------------
    eat_drink_menu(key: any): void {

        this.text_queue = [];
        this.text_queue.push("-- Eat/Drink Menu --");
        this.text_queue.push(
            "Blood Pressure: " + py_stat(this.selected_object.ai, "blood_pressure", 1)
        );
        this.text_queue.push(
            "Hunger: " + py_stat(this.selected_object.ai, "hunger", 1)
        );
        this.text_queue.push(
            "Thirst: " + py_stat(this.selected_object.ai, "thirst", 1)
        );
        this.text_queue.push(
            "Fatigue " + py_stat(this.selected_object.ai, "fatigue", 1)
        );

        const selectable_objects = [];
        let selection_key = 1;
        for (let i = 0; i < this.selected_object.ai.inventory.length; i++) {
            const b = this.selected_object.ai.inventory[i];
            if (selection_key < 10 && b.is_consumable) {
                this.text_queue.push(py_str(selection_key) + " - " + b.name);
                selection_key += 1;
                selectable_objects.push(b);
            }
        }

        // get the array position corresponding to the key press
        const temp = this.translate_key_to_array_position(key);
        if (temp !== null) {
            if (selectable_objects.length > temp) {
                this.selected_object.ai.eat(selectable_objects[temp]);
                // reset the menue
                this.eat_drink_menu(null);
            }
        }
    }

    // ---------------------------------------------------------------------------
    engine_menu(key: any): void {
        if (dict_has(this.world.player.ai.memory, "task_vehicle_crew")) {
            const vehicle = this.world.player.ai.memory["task_vehicle_crew"][
                "vehicle_role"
            ].vehicle;

            this.text_queue = [];
            this.text_queue.push("-- Engine Menu --");
            this.text_queue.push("Transmission: " + vehicle.ai.current_gear);
            this.text_queue.push("Engine Status");

            for (let i = 0; i < vehicle.ai.engines.length; i++) {
                const b = vehicle.ai.engines[i];
                this.text_queue.push(
                    b.name + " " + (b.ai.engine_on ? "[on]" : "[off]")
                );
            }

            for (let i = 0; i < vehicle.ai.batteries.length; i++) {
                const b = vehicle.ai.batteries[i];
                this.text_queue.push(
                    b.name + " charge " + py_str(py_round_int(b.ai.state_of_charge)) + "/" + py_str(b.ai.max_capacity)
                );
            }

            this.text_queue.push("1 - Start Engines");
            this.text_queue.push("2 - Stop Engines");
            this.text_queue.push("3 - Change Gears");

            if (key === "1") {
                vehicle.ai.handle_start_engines();
                this.engine_menu(null);
            }
            if (key === "2") {
                vehicle.ai.handle_stop_engines();
                this.engine_menu(null);
            }
            if (key === "3") {
                if (vehicle.ai.current_speed < 5) {
                    if (vehicle.ai.current_gear === "drive") {
                        vehicle.ai.current_gear = "neutral";
                        this.engine_menu("");
                        return;
                    } else if (vehicle.ai.current_gear === "neutral") {
                        vehicle.ai.current_gear = "reverse";
                        this.engine_menu("");
                        return;
                    } else if (vehicle.ai.current_gear === "reverse") {
                        vehicle.ai.current_gear = "drive";
                        this.engine_menu("");
                        return;
                    }
                } else {
                    log.add_data("warn", "going too fast for gear change", true);
                }
            }
        } else {
            this.deactivate_menu();
        }
    }

    // ---------------------------------------------------------------------------
    exit_world_menu(key: any): void {
        // handle exiting the world -> strategic map
        this.text_queue = [];
        this.text_queue.push("-- Exit World Menu --");
        this.text_queue.push(
            "Current coordinates "
            + py_str(math_2d.get_round_vector_2(this.world.player.world_coords))
        );

        if (this.world.map_square_name === null) {
            // quick battle has no strategic map. hand control back to the
            // main menu. graphics_2d_pygame reads return_to_main_menu and
            // switches to mode 0. do not exit the process.
            log.export_all();
            this.deactivate_menu();
            this.world.return_to_main_menu = true;
        } else {
            this.text_queue.push("Current Map: " + this.world.map_square_name);

            this.text_queue.push("1 - Exit World");
            if (key === "1") {
                log.export_all();
                this.world.exit_world = true;
                this.deactivate_menu();
            }

            // check which exit zone the player is in (if any)
        }
    }

    // ---------------------------------------------------------------------------
    first_aid_menu(key: any): void {

        this.text_queue = [];
        this.text_queue.push("-- First Aid Menu --");
        this.text_queue.push(
            "Blood Pressure: " + py_stat(this.selected_object.ai, "blood_pressure", 1)
        );
        this.text_queue.push(
            "Hunger: " + py_stat(this.selected_object.ai, "hunger", 1)
        );
        this.text_queue.push(
            "Thirst: " + py_stat(this.selected_object.ai, "thirst", 1)
        );
        this.text_queue.push(
            "Fatigue " + py_stat(this.selected_object.ai, "fatigue", 1)
        );

        const selectable_objects = [];
        let selection_key = 1;
        for (let i = 0; i < this.selected_object.ai.inventory.length; i++) {
            const b = this.selected_object.ai.inventory[i];
            if (selection_key < 10 && b.is_medical) {
                this.text_queue.push(py_str(selection_key) + " - " + b.name);
                selection_key += 1;
                selectable_objects.push(b);
            }
        }

        // get the array position corresponding to the key press
        const temp = this.translate_key_to_array_position(key);
        if (temp !== null) {
            if (selectable_objects.length > temp) {
                this.selected_object.ai.use_medical_object(selectable_objects[temp]);
                // reset the menue
                this.first_aid_menu(null);
            }
        }
    }

    // ---------------------------------------------------------------------------
    fuel_menu(key: any): void {
        // to get to this menu you have to be holding a container with fuel and clicking a vehicle
        // no need for a menu state

        // find the actual fuel
        let fuel = null;
        for (let i = 0; i < this.world.player.ai.large_pickup.ai.inventory.length; i++) {
            const b = this.world.player.ai.large_pickup.ai.inventory[i];
            if (py_str(b.name).indexOf("gas") !== -1) {
                fuel = b;
            }
        }

        // in the future should distribute across the tanks
        const fuel_tank = this.selected_object.ai.fuel_tanks[0];

        this.text_queue = [];
        this.text_queue.push("-- Fuel Menu: " + this.selected_object.name + " --");
        this.text_queue.push("Fuel Can Contents: " + fuel.name);
        this.text_queue.push(
            "Current Fuel Load : " + py_str(fuel_tank.ai.inventory[0].volume)
        );
        this.text_queue.push("Maximum Fuel Capacity : " + py_str(fuel_tank.volume));
        this.text_queue.push("1 - Add Fuel");
        this.text_queue.push("2 - Remove Fuel");
        if (key === "1") {
            this.world.player.ai.transfer_liquid(fuel, fuel_tank);
            // update text
            this.fuel_menu("");
        } else if (key === "2") {
            this.world.player.ai.transfer_liquid(fuel, this.selected_object);
            // update text
            this.fuel_menu("");
        }
    }

    // ---------------------------------------------------------------------------
    generic_item_menu(key: any): void {
        const distance = math_2d.get_distance(
            this.world.player.world_coords, this.selected_object.world_coords
        );

        // catching an occasional bug. not sure what this object is
        if (this.selected_object.name === null) {
            log.add_data(
                "error",
                "world_menu.generic_item_menu - selected obj name is none",
                true,
            );
            this.deactivate_menu();
            return;
        }

        this.text_queue = [];
        this.text_queue.push("-- " + this.selected_object.name + " --");
        if (py_bool(this.selected_object.description)) {
            this.text_queue.push(this.selected_object.description);
        }
        if (this.world.debug_mode === true) {
            this.text_queue.push("Distance: " + py_float_str(distance));
        }

        if (distance < this.max_menu_distance) {
            if (
                this.selected_object.is_human === false
                && this.selected_object.volume < 21
                && this.selected_object.weight < 50
            ) {
                this.text_queue.push("1 - pick up");
                if (key === "1") {
                    this.world.player.ai.pickup_object(this.selected_object);
                    this.deactivate_menu();
                }
            }
        }
    }

    // ---------------------------------------------------------------------------
    gun_menu(key: any): void {
        const distance = math_2d.get_distance(
            this.world.player.world_coords, this.selected_object.world_coords
        );
        if (this.menu_state === "none") {
            this.text_queue = [];
            this.text_queue.push("-- " + this.selected_object.name + " --");
            if (py_bool(this.selected_object.description)) {
                this.text_queue.push(this.selected_object.description);
            }
            if (this.world.debug_mode === true) {
                this.text_queue.push("Distance: " + py_float_str(distance));
            }

            if (distance < this.max_menu_distance) {
                this.text_queue.push("1 - pick up");
                this.menu_state = "base";
            }
        }
        if (this.menu_state === "base") {
            if (key === "1") {
                this.world.player.ai.pickup_object(this.selected_object);
                this.deactivate_menu();
            }
        }

        // ---------------------------------------------------------------------------
    }

    hit_marker_menu(key: any): void {

        this.text_queue = [];
        this.text_queue.push("-- hit marker --");
        this.text_queue.push(
            "object: " + py_str(this.selected_object.ai.hit_data.hit_object_name)
        );
        this.text_queue.push(
            "projectile: " + py_str(this.selected_object.ai.hit_data.projectile_name)
        );
        this.text_queue.push(
            "penetration: " + py_str(this.selected_object.ai.hit_data.penetrated)
        );
        this.text_queue.push("hit side: " + py_str(this.selected_object.ai.hit_data.hit_side));
        this.text_queue.push(
            "hit compartment: " + py_str(this.selected_object.ai.hit_data.hit_compartment)
        );
        this.text_queue.push("distance: " + py_str(this.selected_object.ai.hit_data.distance));
        this.text_queue.push(
            "result/damage: " + py_str(this.selected_object.ai.hit_data.result)
        );
        this.text_queue.push("1 - Vehicle Diagnostics");
        if (key === "1") {
            this.world.vehicle_diagnostics = true;
            this.world.vehicle_diagnostics_vehicle = this.selected_object.ai.hit_object;
            this.deactivate_menu();
            return;
        }
    }

    // ---------------------------------------------------------------------------
    human_menu(key: any): void {

        this.text_queue = [];

        // get distance
        let distance = math_2d.get_distance(
            this.world.player.world_coords, this.selected_object.world_coords
        );
        if (this.world.debug_mode === true) {
            // do this so that ALL the text shows up
            distance = 0;
        }

        let name = "";
        let faction = "";
        if (distance < 500) {
            name = this.selected_object.name;
            faction = this.selected_object.ai.squad.faction;
        } else if (distance < 2500) {
            name = "unknown";
            faction = this.selected_object.ai.squad.faction;

        } else {
            name = "unknown";
            faction = "unknown";
        }

        this.text_queue.push("-- Human --");
        this.text_queue.push("Name: " + name);
        this.text_queue.push("Faction: " + faction);

        // -- determine what the next menu will be
        if (this.selected_object === this.world.player) {
            this.text_queue.push("[player]");
            this.menu_state = "player_menu";
        } else {
            if (distance < 150) {
                if (this.selected_object.ai.squad === this.world.player.ai.squad) {
                    this.text_queue.push("[in your squad]");
                    this.menu_state = "squad_member_menu";
                } else {
                    this.menu_state = "non_squad_member_menu";
                }
            }
        }

        if (distance < 500) {
            if (this.selected_object.ai.is_medic) {
                this.text_queue.push("Medic");
            }
            if (this.selected_object.ai.is_afv_trained) {
                this.text_queue.push("AFV Trained");
            }
            if (this.selected_object.ai.is_expert_marksman) {
                this.text_queue.push("Marksman");
            }
            if (py_mapping_get(this.selected_object.ai.memory, "current_task", null) === "task_trader") {
                this.text_queue.push("Trader");
            }
            if (this.selected_object.ai.is_field_commander) {
                const commanded = this.selected_object.ai.squad.commanded_squads.length;
                this.text_queue.push("Field Commander (" + py_str(commanded) + " squads)");
                const task_command = py_mapping_get(this.selected_object.ai.memory, "task_command", {});
                const plan = py_mapping_get(task_command, "plan", null);
                if (plan !== null && py_mapping_get(plan, "objective", null) !== null) {
                    this.text_queue.push(
                        "Objective: " + plan["objective"].name
                    );
                }
            } else if (this.selected_object.ai.squad.squad_leader === this.selected_object) {
                this.text_queue.push("Squad Leader");
            }
            const command_squad = this.selected_object.ai.squad.command_squad;
            if (command_squad !== null) {
                const commander = command_squad.field_commander();
                if (commander !== null) {
                    let line = "Orders from " + commander.name;
                    const order_text = this.selected_object.ai.squad.command_order_text();
                    if (order_text !== null) {
                        line += ": " + order_text;
                    }
                    this.text_queue.push(line);
                }
            }

            this.text_queue.push("");
            this.text_queue.push("--- Stats ---");
            this.text_queue.push(
                "Blood Pressure: "
                + py_stat(this.selected_object.ai, "blood_pressure", 1)
            );
            this.text_queue.push(
                "Hunger: " + py_stat(this.selected_object.ai, "hunger", 1)
            );
            this.text_queue.push(
                "Thirst: " + py_stat(this.selected_object.ai, "thirst", 1)
            );
            this.text_queue.push(
                "Fatigue " + py_stat(this.selected_object.ai, "fatigue", 1)
            );
            this.text_queue.push(
                "Confirmed Kills: " + py_str(this.selected_object.ai.confirmed_kills)
            );
            this.text_queue.push(
                "Probable Kills: " + py_str(this.selected_object.ai.probable_kills)
            );

            this.text_queue.push("");
            this.text_queue.push("--- Equipment Info ---");
            if (this.selected_object.ai.wearable_head !== null) {
                this.text_queue.push(
                    "Head: " + this.selected_object.ai.wearable_head.name
                );
            }
            if (this.selected_object.ai.wearable_upper_body !== null) {
                this.text_queue.push(
                    "Upper Body: " + this.selected_object.ai.wearable_upper_body.name
                );
            }
            if (this.selected_object.ai.primary_weapon !== null) {
                const ammo = this.selected_object.ai.check_ammo(
                    this.selected_object.ai.primary_weapon, this.selected_object
                );
                const ammo_gun = ammo[0];
                const ammo_inventory = ammo[1];
                const magazine_count = ammo[2];
                this.text_queue.push(
                    "[primary weapon]: " + this.selected_object.ai.primary_weapon.name
                );
                this.text_queue.push("- ammo in gun: " + py_str(ammo_gun));
                this.text_queue.push("- ammo in inventory: " + py_str(ammo_inventory));
                this.text_queue.push("- magazine count: " + py_str(magazine_count));
                this.text_queue.push(
                    "- rounds Fired: "
                    + py_str(this.selected_object.ai.primary_weapon.ai.rounds_fired)
                );
                this.text_queue.push(
                    "- accuracy: " + py_str(this.selected_object.ai.primary_weapon.ai.get_accuracy())
                );
            }
            if (this.selected_object.ai.throwable !== null) {
                let throwing_text = (
                    "[throwing weapon]: " + this.selected_object.ai.throwable.name
                );
                if (this.selected_object.ai.throwable.ai.use_antitank) {
                    throwing_text += " (AT)";
                }
                if (this.selected_object.ai.throwable.ai.use_antipersonnel) {
                    throwing_text += " (AP)";
                }
                this.text_queue.push(throwing_text);
            }
            if (this.selected_object.ai.antitank !== null) {
                this.text_queue.push(
                    "[anti-tank weapon]: " + this.selected_object.ai.antitank.name
                );
            }

            this.text_queue.push("");
            this.text_queue.push("--- Wallet ---");
            const wallet = this.selected_object.ai.wallet;
            const currencies = Object.keys(wallet);
            for (let i = 0; i < currencies.length; i++) {
                const currency_name = currencies[i];
                const currency_amount = wallet[currency_name];
                this.text_queue.push(currency_name + ": " + py_str(currency_amount));
            }

            this.text_queue.push("");

            this.text_queue.push(
                "Squad Size: " + py_str(this.selected_object.ai.squad.members.length)
            );
        }

        if (this.world.debug_mode === true) {
            this.text_queue.push("");
            this.text_queue.push("--- Debug Info ---");
            this.text_queue.push(
                "rotation angle: " + py_str(this.selected_object.rotation_angle)
            );
            const d = math_2d.get_distance(
                this.world.player.world_coords, this.selected_object.world_coords
            );
            let d2: any = "no squad lead";
            if (this.selected_object.ai.squad.squad_leader !== null) {
                d2 = math_2d.get_distance(
                    this.selected_object.world_coords,
                    this.selected_object.ai.squad.squad_leader.world_coords,
                );
            }
            this.text_queue.push(
                "current task: " + this.selected_object.ai.memory["current_task"]
            );
            if (this.selected_object.ai.in_vehicle()) {
                this.text_queue.push(
                    "Vehicle Role: "
                    + this.selected_object.ai.memory["task_vehicle_crew"]["role"]
                );
            }
            this.text_queue.push("Distance from player: " + py_float_str(d));
            this.text_queue.push("Distance from squad: " + (typeof d2 === "number" ? py_float_str(d2) : py_str(d2)));
            this.text_queue.push(
                "AI in building: " + py_str(this.selected_object.ai.in_building)
            );
        }

        if (this.menu_state === "player_menu") {
            this.text_queue.push("");
            this.text_queue.push("--- Actions ---");
            this.text_queue.push("1 - Manage Inventory");
            this.text_queue.push("2 - Squad Menu");
            this.text_queue.push("3 - Eat/Drink");
            this.text_queue.push("4 - First Aid");
            this.text_queue.push("5 - Exit World");
            if (this.selected_object.ai.large_pickup !== null) {
                this.text_queue.push(
                    "6 - Drop " + this.selected_object.ai.large_pickup.name
                );
                if (key === "6") {
                    this.selected_object.ai.drop_object(
                        this.selected_object.ai.large_pickup
                    );
                    this.deactivate_menu();
                }
            }
            if (key === "1") {
                this.change_menu("storage");
            }
            if (key === "2") {
                this.change_menu("squad");
            }
            if (key === "3") {
                this.change_menu("eat_drink");
            }
            if (key === "4") {
                this.change_menu("first_aid");
            }
            if (key === "5") {
                this.change_menu("exit_world");
            }

        } else if (this.menu_state === "squad_member_menu") {
            this.text_queue.push("1 - [Speak] What are you up to ?");
            this.text_queue.push("2 - Manage Inventory");
            this.text_queue.push("3 - [Speak] Can you upgrade your gear?");
            if (this.world.player.ai.in_vehicle()) {
                this.text_queue.push("4 - [Speak] Climb aboard!");
            }
            if (key === "1") {
                this.selected_object.ai.speak("status");
            }
            if (key === "2") {
                // pull up the storage/container menu
                this.change_menu("storage");
            }
            if (key === "3") {
                this.selected_object.ai.handle_event(
                    "speak", ["ask to upgrade gear", null]
                );
            }
            if (key === "4" && this.world.player.ai.in_vehicle()) {
                const vehicle = this.world.player.ai.memory["task_vehicle_crew"][
                    "vehicle_role"
                ].vehicle;
                this.selected_object.ai.handle_event(
                    "speak", ["task_enter_vehicle", vehicle]
                );
            }
        } else if (this.menu_state === "non_squad_member_menu") {
            this.text_queue.push("1 - What are you up to ?");
            this.text_queue.push("2 - Will you join my squad?");
            if (key === "1") {
                this.selected_object.ai.speak("status");
            }
            if (key === "2") {
                this.selected_object.ai.handle_event(
                    "speak", ["ask to join squad", this.world.player.ai.squad]
                );
                this.deactivate_menu();
            }
        }
    }

    // ---------------------------------------------------------------------------
    radio_menu(key: any): void {

        this.text_queue = [];
        this.text_queue.push("-- Radio Menu --");
        this.text_queue.push("Radio: " + this.selected_object.name);
        this.text_queue.push("Power status: " + py_str(this.selected_object.ai.power_on));
        this.text_queue.push(
            "Frequency: " + py_str(this.selected_object.ai.current_frequency)
        );
        this.text_queue.push("Volume: " + py_str(this.selected_object.ai.volume));
        this.text_queue.push(
            "Transmission Power: " + py_str(this.selected_object.ai.transmission_power)
        );
        if (this.selected_object.ai.battery !== null) {
            this.text_queue.push(
                "Battery State of Charge: "
                + py_str_round(this.selected_object.ai.battery.ai.state_of_charge, 2, py_is_float_field(this.selected_object.ai.battery.ai, "state_of_charge"))
                + "/"
                + py_str(this.selected_object.ai.battery.ai.max_capacity)
            );
        }

        if (this.menu_state === "none") {
            if (this.world.check_object_exists(this.selected_object)) {
                this.text_queue.push("1 - pick up");
                if (key === "1") {
                    this.world.player.ai.pickup_object(this.selected_object);
                    this.deactivate_menu();
                    // we don't want to process anyhting after this so nothing else prints
                    return;
                }
            }

            this.text_queue.push("2 - Toggle power");
            if (key === "2") {
                if (this.selected_object.ai.power_on) {
                    this.selected_object.ai.turn_power_off();
                } else {
                    this.selected_object.ai.turn_power_on();
                }

                this.radio_menu(null);
                return;
            }

            this.text_queue.push("3 - Frequency Up");
            if (key === "3") {
                this.selected_object.ai.turn_frequency_up();
                this.radio_menu(null);
                return;
            }

            this.text_queue.push("4 - Frequency Down");
            if (key === "4") {
                this.selected_object.ai.turn_frequency_down();
                this.radio_menu(null);
                return;
            }

            this.text_queue.push("5 - Volume Up");
            if (key === "5") {
                if (
                    this.selected_object.ai.volume
                    < this.selected_object.ai.volume_range[1]
                ) {
                    this.selected_object.ai.volume += 1;
                    this.radio_menu(null);
                    return;
                }
            }

            this.text_queue.push("6 - Volume Down");
            if (key === "6") {
                if (
                    this.selected_object.ai.volume
                    > this.selected_object.ai.volume_range[0]
                ) {
                    this.selected_object.ai.volume -= 1;
                    this.radio_menu(null);
                    return;
                }
            }

            this.text_queue.push("7 - Send Message");
            if (key === "7") {
                this.menu_state = "send_message";
                this.radio_menu(null);
                return;
            }
        }
        if (this.menu_state === "send_message") {
            this.text_queue.push("1 - Comms check with HQ");
            if (key === "1") {
                const squad_name = this.world.player.ai.squad.name;
                const message = "HQ," + squad_name + ",Comms check,";
                this.selected_object.ai.send_message(message);
            }
        }
    }

    // ---------------------------------------------------------------------------
    squad_menu(key: any): void {
        const distance = math_2d.get_distance(
            this.world.player.world_coords, this.selected_object.world_coords
        );
        void distance;
        if (this.menu_state === "none") {
            const squad = this.world.player.ai.squad;
            this.text_queue = [];
            this.text_queue.push("-- Squad Menu --");
            this.text_queue.push("Faction: " + squad.faction);
            this.text_queue.push("Squad size: " + py_str(squad.members.length));

            this.text_queue.push("1 - Disband");
            this.text_queue.push("2 - Re-arm");
            this.text_queue.push("3 - Loose formation (not implemented)");
            this.text_queue.push("4 - Tight formation (not implemented)");

            if (key === "1") {
                this.world.text_queue.push("[ Squad disbanded ]");
                // note - this will remove everyone but the player from the player's squad
                // and put them in a new squad
                const members = [];
                for (let i = 0; i < squad.members.length; i++) {
                    const b = squad.members[i];
                    if (b.is_player === false) {
                        members.push(b);
                    }
                }
                squad.faction_tactical.split_squad(members);

                // go back to the menu to reset the text
                this.squad_menu(null);
            }

            if (key === "2") {
                // tell each ai to rearm if possible
                for (let i = 0; i < squad.members.length; i++) {
                    const b = squad.members[i];
                    if (b.is_player === false) {
                        b.ai.handle_event("speak", ["ask to upgrade gear", null]);
                    }
                }
            }
        }
    }

    // ---------------------------------------------------------------------------
    storage_menu(key: any): void {
        const distance = math_2d.get_distance(
            this.world.player.world_coords, this.selected_object.world_coords
        );

        if (distance > this.max_menu_distance) {
            this.text_queue = [];
            this.text_queue.push(
                "-- Storage Menu: " + this.selected_object.name + " --"
            );
            return;
        }

        // base storage menu
        if (this.menu_state === "none") {
            this.text_queue = [];
            this.text_queue.push(
                "-- Storage Menu: " + this.selected_object.name + " --"
            );

            // determine if we can pickup the storage object itself
            if (
                this.selected_object.is_human === false
                && this.selected_object.volume < 21
                && this.selected_object.weight < 50
            ) {
                this.text_queue.push("z - pickup " + this.selected_object.name);
                if (key === "z") {
                    this.world.player.ai.pickup_object(this.selected_object);
                    this.deactivate_menu();
                    // exit function
                    return;
                }
            }
            if (this.selected_object.is_player === false) {
                this.text_queue.push("x - add items");
            }

            const items = this.selected_object.ai.inventory;

            const files_per_page = 9;
            const total_pages = py_floordiv(items.length + files_per_page - 1, files_per_page);

            const start_index = this.current_page * files_per_page;
            const end_index = Math.min(start_index + files_per_page, items.length);

            const page = items.slice(start_index, end_index);
            for (let index = 0; index < page.length; index++) {
                const wo = page[index];
                this.text_queue.push(py_str(index + 1) + " - " + wo.name);
            }

            if (items.length > files_per_page) {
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
                        this.storage_menu_selection = items[start_index + key_index];
                        this.menu_state = "selected_object";
                        key = null;
                    }
                } else if (key === "+" && this.current_page < total_pages - 1) {
                    this.current_page += 1;
                    this.storage_menu("");
                } else if (key === "-" && this.current_page > 0) {
                    this.current_page -= 1;
                    this.storage_menu("");
                } else if (key === "x") {
                    this.menu_state = "add_object";
                    key = null;
                    this.current_page = 0;
                }
            }
        }

        // interact with a selected object
        if (this.menu_state === "selected_object") {
            this.text_queue = [];
            this.text_queue.push(
                "-- Storage Menu: " + this.selected_object.name + " --"
            );
            this.text_queue.push(this.storage_menu_selection.name);
            this.text_queue.push("z - back");
            this.text_queue.push("1 - drop on ground");
            if (key === "1") {
                this.selected_object.remove_inventory(this.storage_menu_selection);
                this.storage_menu_selection.world_coords = copy(
                    this.selected_object.world_coords
                );
                math_2d.randomize_position_and_rotation(
                    this.storage_menu_selection
                );
                this.world.add_queue.push(this.storage_menu_selection);
                this.storage_menu_selection = null;
                this.current_page = 0;
                this.menu_state = "none";
                this.storage_menu(null);
                return;
            }
            if (this.selected_object.is_player === false) {
                this.text_queue.push("2 - add to your inventory");
                if (key === "2") {
                    this.selected_object.remove_inventory(this.storage_menu_selection);
                    this.world.player.add_inventory(this.storage_menu_selection);
                    this.current_page = 0;
                    this.storage_menu_selection = null;
                    this.menu_state = "none";
                    this.storage_menu(null);
                    return;
                }
            }
            if (key === "z") {
                this.current_page = 0;
                this.storage_menu_selection = null;
                this.menu_state = "none";
                this.storage_menu(null);
                return;
            }
        }

        // add a object from the players inventory
        if (this.menu_state === "add_object") {
            this.text_queue = [];
            this.text_queue.push(
                "-- Select a object to add to : " + this.selected_object.name + " --"
            );
            this.text_queue.push("z - back");
            const items = this.world.player.ai.inventory;

            // optionally put your large human pickup in there
            if (this.selected_object.is_player === false) {
                if (this.world.player.ai.large_pickup !== null) {
                    this.text_queue.push(
                        "x - add " + this.world.player.ai.large_pickup.name
                    );
                    if (key === "x") {
                        const temp = this.world.player.ai.large_pickup;
                        this.world.player.ai.large_pickup = null;
                        this.world.remove_queue.push(temp);
                        this.selected_object.add_inventory(temp);
                        this.menu_state = "none";
                        key = null;
                        this.current_page = 0;
                        this.storage_menu(null);
                        return;
                    }
                }
            }

            const files_per_page = 9;
            const total_pages = py_floordiv(items.length + files_per_page - 1, files_per_page);

            const start_index = this.current_page * files_per_page;
            const end_index = Math.min(start_index + files_per_page, items.length);
            void end_index;

            const page = items.slice(start_index, end_index);
            for (let index = 0; index < page.length; index++) {
                const wo = page[index];
                this.text_queue.push(py_str(index + 1) + " - " + wo.name);
            }

            if (items.length > files_per_page) {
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
                        const temp = items[start_index + key_index];
                        this.world.player.remove_inventory(temp);
                        this.selected_object.add_inventory(temp);
                        this.menu_state = "none";
                        key = null;
                        this.current_page = 0;
                        this.storage_menu(null);
                        return;
                    }
                } else if (key === "+" && this.current_page < total_pages - 1) {
                    this.current_page += 1;
                    this.storage_menu("");
                } else if (key === "-" && this.current_page > 0) {
                    this.current_page -= 1;
                    this.storage_menu("");
                } else if (key === "z") {
                    this.menu_state = "none";
                    key = null;
                    this.current_page = 0;
                    this.storage_menu(null);
                    return;
                }
            }
        }
    }

    // --------------------------------------------------------------------------
    display_recent_hits(vehicle_obj: any, text_index: number = -1): any {
        // Display most recent hits, prioritizing penetrated ones
        if (vehicle_obj.ai.collision_log.length === 0) {
            return null;
        }

        const penetrated_hits = [];
        const non_penetrated_hits = [];
        for (let i = 0; i < vehicle_obj.ai.collision_log.length; i++) {
            const h = vehicle_obj.ai.collision_log[i];
            if (h.penetrated) {
                penetrated_hits.push(h);
            }
            if (!h.penetrated) {
                non_penetrated_hits.push(h);
            }
        }

        const recent_penetrated = penetrated_hits.length > 0 ? penetrated_hits.slice(-2) : [];
        const remaining_slots = 2 - recent_penetrated.length;
        const recent_non_penetrated = (
            remaining_slots > 0 && non_penetrated_hits.length > 0
                ? non_penetrated_hits.slice(-remaining_slots)
                : []
        );

        const all_hits = recent_penetrated.concat(recent_non_penetrated);

        if (all_hits.length === 0) {
            return null;
        }

        this.text_queue.push("-- Recent Hits --");
        for (let i = all_hits.length - 1; i >= 0; i--) {
            const hit = all_hits[i];
            const status = hit.penetrated ? "penetrated" : "blocked";
            this.text_queue.push(hit.projectile_name + ": " + status);
        }
        this.text_queue.push("");

        return text_index;
    }

    // --------------------------------------------------------------------------
    translate_key_to_array_position(key: any): any {
        // translates a key string to a array position
        let temp = null;
        if (key === "1") {
            temp = 0;
        } else if (key === "2") {
            temp = 1;
        } else if (key === "3") {
            temp = 2;
        } else if (key === "4") {
            temp = 3;
        } else if (key === "5") {
            temp = 4;
        } else if (key === "6") {
            temp = 5;
        } else if (key === "7") {
            temp = 6;
        } else if (key === "8") {
            temp = 7;
        } else if (key === "9") {
            temp = 8;
        }

        return temp;
    }

    // ---------------------------------------------------------------------------
    _build_reload_options_for_weapon(
        weapon: any, vehicle: any, weapon_label: any, reload_action: any
    ): any[] {
        // build selectable reload options for one weapon from vehicle magazines
        // returns list of option dicts: display_text, magazine, reload_action, weapon_label
        const options = [];
        if (weapon === null) {
            return options;
        }

        const magazines_by_type: Record<string, any[]> = {};
        const type_order: string[] = [];
        const sources = vehicle.ai.ammo_rack.concat(vehicle.ai.inventory);
        for (let i = 0; i < sources.length; i++) {
            const magazine = sources[i];
            if (magazine.is_gun_magazine) {
                if (magazine.ai.compatible_guns.indexOf(weapon.world_builder_identity) !== -1) {
                    if (magazine.ai.projectiles.length > 0) {
                        const projectile_type = magazine.ai.projectiles[0].ai.projectile_type;
                        if (!Object.prototype.hasOwnProperty.call(magazines_by_type, projectile_type)) {
                            magazines_by_type[projectile_type] = [];
                            type_order.push(projectile_type);
                        }
                        magazines_by_type[projectile_type].push(magazine);
                    }
                }
            }
        }

        for (let t = 0; t < type_order.length; t++) {
            const projectile_type = type_order[t];
            const mags = magazines_by_type[projectile_type];
            const mag_count = mags.length;
            let round_count = 0;
            for (let m = 0; m < mags.length; m++) {
                round_count += mags[m].ai.projectiles.length;
            }
            options.push(
                {
                    "display_text": (
                        weapon_label + ": " + projectile_type + " "
                        + "(" + py_str(mag_count) + " mags, " + py_str(round_count) + " rounds)"
                    ),
                    "magazine": mags[0],
                    "reload_action": reload_action,
                    "weapon_label": weapon_label,
                }
            );
        }
        return options;
    }

    // ---------------------------------------------------------------------------
    vehicle_reload_menu(key: any): void {
        // ammo type selection for player vehicle gun reload
        // opened via activate_vehicle_reload_menu when player hits R as gunner
        // offers main gun and coax options when each needs/can be reloaded

        const vehicle = this.reload_menu_vehicle;
        const turret = this.reload_menu_turret;

        if (vehicle === null || turret === null) {
            this.deactivate_menu();
            return;
        }

        const player_ai = this.world.player.ai;
        const options = [];

        // main gun - only if empty and spare ammo exists
        if (turret.ai.primary_weapon !== null) {
            const ammo = player_ai.check_ammo(
                turret.ai.primary_weapon, vehicle
            );
            const ammo_gun = ammo[0];
            const ammo_inventory = ammo[1];
            if (ammo_gun === 0 && ammo_inventory > 0) {
                const built = this._build_reload_options_for_weapon(
                    turret.ai.primary_weapon,
                    vehicle,
                    "main gun",
                    VehicleCrewAction.RELOADING_PRIMARY,
                );
                for (let i = 0; i < built.length; i++) {
                    options.push(built[i]);
                }
            }
        }

        // coax - only if present, empty, and spare ammo exists
        if (turret.ai.coaxial_weapon !== null) {
            const ammo = player_ai.check_ammo(
                turret.ai.coaxial_weapon, vehicle
            );
            const ammo_gun = ammo[0];
            const ammo_inventory = ammo[1];
            if (ammo_gun === 0 && ammo_inventory > 0) {
                const built = this._build_reload_options_for_weapon(
                    turret.ai.coaxial_weapon,
                    vehicle,
                    "coax",
                    VehicleCrewAction.RELOADING_COAX,
                );
                for (let i = 0; i < built.length; i++) {
                    options.push(built[i]);
                }
            }
        }

        this.reload_menu_options = options;

        this.text_queue = [];
        this.text_queue.push("-- Vehicle Reload --");

        if (options.length === 0) {
            this.text_queue.push("No weapons need reloading / no ammo available");
            this.text_queue.push("esc - Cancel");
            return;
        }

        let selection_key = 1;
        for (let i = 0; i < options.length; i++) {
            if (selection_key > 9) {
                break;
            }
            this.text_queue.push(py_str(selection_key) + " - " + options[i]["display_text"]);
            selection_key += 1;
        }

        this.text_queue.push("esc - Cancel");

        const temp = this.translate_key_to_array_position(key);
        if (temp !== null) {
            if (temp < options.length && temp < 9) {
                const option = options[temp];
                this.world.player.ai.start_player_vehicle_reload(
                    option["magazine"],
                    option["reload_action"],
                    option["weapon_label"],
                );
                this.deactivate_menu();
            }
        }
    }

    // ---------------------------------------------------------------------------
    vehicle_menu(key: any): void {
        const distance = math_2d.get_distance(
            this.world.player.world_coords, this.selected_object.world_coords
        );
        if (this.menu_state === "none") {
            if (this.selected_object.ai.check_if_human_in_vehicle(this.world.player)) {
                this.menu_state = "internal";
            } else {
                this.menu_state = "external";
            }
        }

        if (this.menu_state === "external") {
            let fuel_option = false;
            // determine if the large pickup contains fuel
            if (this.world.player.ai.large_pickup !== null) {
                if (this.world.player.ai.large_pickup.is_container) {
                    // some vehicles don't use a fuel tank
                    if (this.selected_object.ai.fuel_tanks.length > 0) {
                        const held = this.world.player.ai.large_pickup.ai.inventory;
                        for (let i = 0; i < held.length; i++) {
                            const b = held[i];
                            if (py_str(b.name).indexOf("gas") !== -1) {
                                fuel_option = true;
                            }
                        }
                    }
                }
            }

            this.text_queue = [];
            this.text_queue.push(
                "--External Vehicle Menu : " + this.selected_object.name + " --"
            );
            this.text_queue.push("Vehicle : " + this.selected_object.name);
            if (this.selected_object.ai.vehicle_disabled) {
                this.text_queue.push("Vehicle Disabled");
            }
            this.text_queue.push("");
            this.display_recent_hits(this.selected_object);

            if (distance < this.max_menu_distance) {
                this.text_queue.push("-- Actions --");
                this.text_queue.push("1 - vehicle diagnostics ");
                this.text_queue.push("2 - enter vehicle ");
                this.text_queue.push("3 - storage ");
                if (fuel_option) {
                    this.text_queue.push("4 - fuel ");
                }
                if (distance < 300 && this.world.player.ai.in_vehicle()) {
                    const vehicle = this.world.player.ai.memory["task_vehicle_crew"][
                        "vehicle_role"
                    ].vehicle;
                    this.text_queue.push("5 - Tow Vehicle");
                    if (key === "5") {
                        this.world.text_queue.push(
                            "[You attach the vehicle for towing]"
                        );
                        vehicle.ai.attach_tow_object(this.selected_object);
                        this.deactivate_menu();
                        return;
                    }
                }
                if (key === "1") {
                    this.world.vehicle_diagnostics = true;
                    this.world.vehicle_diagnostics_vehicle = this.selected_object;
                    return;
                }
                if (key === "2") {
                    // enter the vehicle
                    this.world.player.ai.switch_task_enter_vehicle(
                        this.selected_object, null
                    );
                    this.world.text_queue.push("[ You climb into the vehicle ]");
                    this.deactivate_menu();
                }
                if (key === "3") {
                    // pull up the storage/container menu
                    this.change_menu("storage");
                }
                if (key === "4" && fuel_option) {
                    this.change_menu("fuel");
                }
            } else {
                // we are clicking on a vehicle that is some distance away
                this.text_queue.push("Distance too far for actions");
                this.text_queue.push("1 - view diagnostics ");
                if (key === "1") {
                    this.world.vehicle_diagnostics = true;
                    this.world.vehicle_diagnostics_vehicle = this.selected_object;
                    return;
                }
            }
        }

        if (this.menu_state === "internal") {
            if (dict_has(this.world.player.ai.memory, "task_vehicle_crew")) {
                const currentRole = this.world.player.ai.memory["task_vehicle_crew"][
                    "vehicle_role"
                ];
                // a missing seat is null, undefined, or the placeholder string
                // "none". none of those have role_name.
                let role_name = "none";
                if (
                    currentRole !== null
                    && currentRole !== undefined
                    && currentRole !== "none"
                    && typeof currentRole === "object"
                ) {
                    role_name = currentRole.role_name;
                }

                let radio = false;
                if (this.selected_object.ai.radio !== null) {
                    radio = true;
                }
                this.text_queue = [];
                this.text_queue.push("--Internal Vehicle Menu --");
                this.text_queue.push("Vehicle: " + py_str(this.selected_object.name));
                this.text_queue.push("Current Vehicle Role: " + py_str(role_name));
                this.text_queue.push(
                    "Your BP: " + py_str_num(this.world.player.ai.blood_pressure, py_is_float_field(this.world.player.ai, "blood_pressure"))
                );
                this.text_queue.push("");

                if (radio) {
                    this.text_queue.push(
                        "Radio : " + this.selected_object.ai.radio.name
                    );
                }

                this.text_queue.push("- crew -");
                for (let i = 0; i < this.selected_object.ai.vehicle_crew.length; i++) {
                    const role = this.selected_object.ai.vehicle_crew[i];
                    let text = role.role_name + ": ";
                    if (role.role_occupied) {
                        text += role.human.name;
                        text += ": " + py_str(role.human.ai.memory["task_vehicle_crew"]["current_action"]);
                    } else {
                        text += "unoccupied";
                    }
                    this.text_queue.push(text);
                }
                this.text_queue.push("----");

                this.display_recent_hits(this.selected_object);
                this.text_queue.push("");
                this.text_queue.push("-- Actions --");
                this.text_queue.push("1 - change role");
                this.text_queue.push("2 - exit vehicle ");
                this.text_queue.push("3 - engine menu");
                this.text_queue.push("4 - toggle HUD");
                if (radio) {
                    this.text_queue.push("5 - radio");
                }

                if (this.selected_object.ai.towed_object !== null) {
                    this.text_queue.push("6 - Stop Towing");
                    if (key === "6") {
                        this.world.text_queue.push(
                            "[You detach the vehicle from the tow bar]"
                        );
                        this.selected_object.ai.detach_tow_object();
                        this.deactivate_menu();
                        return;
                    }
                }
                this.text_queue.push("7 - vehicle diagnostics");
                if (key === "1") {
                    this.change_menu("change_vehicle_role");
                }
                if (key === "2") {
                    // exit the vehicle
                    this.world.player.ai.switch_task_exit_vehicle();
                    this.world.display_vehicle_text = false;
                    this.world.text_queue.push("[ You exit the vehicle ]");
                    this.deactivate_menu();
                }
                if (key === "3") {
                    this.change_menu("engine_menu");
                }
                if (key === "4") {
                    // flip the bool
                    this.world.display_vehicle_text = (
                        !this.world.display_vehicle_text
                    );
                    // refresh the text
                    this.vehicle_menu("none");
                }
                if (key === "5" && radio) {
                    this.selected_object = this.selected_object.ai.radio;
                    this.change_menu("radio_menu");
                }
                if (key === "7") {
                    this.world.vehicle_diagnostics = true;
                    this.world.vehicle_diagnostics_vehicle = this.selected_object;
                    return;
                }
            } else {
                // task_vehicle_crew not in memory, so internal is a mistake. player probably died and was removed from the vehicle
                this.deactivate_menu();
            }
        }

        // -- add debug info --
        if (this.world.debug_mode === true) {
            if (this.selected_object !== null) {
                this.text_queue.push("");
                this.text_queue.push("--debug info --");
                this.text_queue.push("distance from player: " + py_float_str(distance));

                this.text_queue.push(
                    "rotation angle: " + py_float_str(this.selected_object.rotation_angle)
                );
                this.text_queue.push(
                    "throttle: " + py_str(this.selected_object.ai.throttle)
                );
                this.text_queue.push(
                    "brake power: " + py_str(this.selected_object.ai.brake_power)
                );
                this.text_queue.push(
                    "wheel steering: " + py_str(this.selected_object.ai.wheel_steering)
                );
                this.text_queue.push(
                    "vehicle speed: " + py_float_str(this.selected_object.ai.current_speed)
                );
                this.text_queue.push(
                    "acceleration: " + py_str(this.selected_object.ai.acceleration)
                );

                this.text_queue.push("- weapons debug -");
                for (let i = 0; i < this.selected_object.ai.turrets.length; i++) {
                    const b = this.selected_object.ai.turrets[i];
                    if (b.ai.primary_weapon !== null) {
                        this.text_queue.push("- " + b.name);
                        const ammo = this.world.player.ai.check_ammo(
                            b.ai.primary_weapon, this.selected_object
                        );
                        let ammo_gun = ammo[0];
                        let ammo_inventory = ammo[1];
                        this.text_queue.push(
                            "-- "
                            + b.ai.primary_weapon.name
                            + ": "
                            + py_str(ammo_gun)
                            + "/"
                            + py_str(ammo_inventory)
                        );
                        if (b.ai.coaxial_weapon !== null) {
                            const coax = this.world.player.ai.check_ammo(
                                b.ai.coaxial_weapon, this.selected_object
                            );
                            ammo_gun = coax[0];
                            ammo_inventory = coax[1];
                            this.text_queue.push(
                                "-- "
                                + b.ai.coaxial_weapon.name
                                + ": "
                                + py_str(ammo_gun)
                                + "/"
                                + py_str(ammo_inventory)
                            );
                        }
                    }
                }

                this.text_queue.push(" ----");

                // engine debug
                if (this.selected_object.ai.engines.length > 0) {
                    this.text_queue.push(
                        "Engine : "
                        + py_str(this.selected_object.ai.engines[0].ai.engine_on)
                    );
                }
            }
        }
    }

    // ---------------------------------------------------------------------------
    open_trade_menu(trader: any): void {
        // open the trade menu with the given trader world object
        if (py_contains(["death", "start"], this.active_menu)) {
            return;
        }
        if (trader === null) {
            return;
        }
        this.deactivate_menu();
        this.selected_object = trader;
        this.active_menu = "trade";
        this.trade_menu(null);
    }

    // ---------------------------------------------------------------------------
    trade_menu(_key: any): void {
        // trade menu. shows player and trader wallets
        this.text_queue = [];
        this.text_queue.push("-- Trade --");

        const trader = this.selected_object;
        const player = this.world.player;
        if (trader === null || player === null) {
            this.text_queue.push("No trader");
            return;
        }

        this.text_queue.push("Trader: " + trader.name);
        this.text_queue.push("");
        this.text_queue.push("--- Trader's Money ---");
        this.append_wallet_lines(trader.ai.wallet);
        this.text_queue.push("");
        this.text_queue.push("--- Your Money ---");
        this.append_wallet_lines(player.ai.wallet);

        this.text_queue.push("");
        this.text_queue.push("esc - close");
    }

    // ---------------------------------------------------------------------------
    update(): void {

        // make the menu auto close after a period of time
        this.time_since_input += this.world.time_passed_seconds;
        if (
            this.time_since_input > this.max_menu_idle_time
            && this.active_menu !== "start"
            && this.active_menu !== "death"
        ) {
            this.deactivate_menu();
        }
    }
}
