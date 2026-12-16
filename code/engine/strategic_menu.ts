/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 * this class contains code for the main game menu
 *
 *
 *
 */

//import built in modules
import * as random from "../ts_compat/random.js";

//import custom packages
import * as world_builder from "./world_builder.js";
import * as math_2d from "./math_2d.js";
import { py_bool } from "../ts_compat/python_semantics.js";
import { py_print, py_str } from "../ts_compat/py_runtime.js";

void random;
void world_builder;
void math_2d;


export class StrategicMenu {
    // in game menu

    active_menu: any;
    menu_state: any;
    time_since_input: number;
    max_menu_idle_time: number;
    text_queue: any[];
    strategic_map: any;
    selected_object: any;

    //---------------------------------------------------------------------------
    constructor(strategic_map: any) {

        this.active_menu = "start"; // which menu type (debug/weapon/vehicle/etc)
        this.menu_state = "none"; // where you are in the menu

        // variables that handle when a menu should be cleared from the screen
        this.time_since_input = 0;
        this.max_menu_idle_time = 25; // how long a menu should be up before its closed/cleared

        this.text_queue = [];

        this.strategic_map = strategic_map;

        // get the initial text going
        this.start_menu("none");
    }

    //---------------------------------------------------------------------------
    activate_menu(selected_object: any): void {
        // takes in a object that was mouse clicked on and returns a appropriate context menu

        this.time_since_input = 0;

        // clear any current menu
        this.deactivate_menu();

        // set selected object
        this.selected_object = selected_object;

        // at the moment the only clickable thing is a map square
        this.active_menu = "map_square";
        this.map_square_menu(null);
    }

    //---------------------------------------------------------------------------
    handle_input(key: any): void {
        // called by graphics_2d_pygame when there is a suitable key press
        // key is a string corresponding to the actual key being pressed

        // reset timer
        this.time_since_input = 0;

        if (key === "esc") {
            this.deactivate_menu();
            this.change_menu("start");
        }


        if (this.active_menu === "start") {
            this.start_menu(key);
        } else if (this.active_menu === "spawn") {
            this.spawn_menu(key);
        } else if (this.active_menu === "map_square") {
            this.map_square_menu(key);

        } else {
            py_print("Error : active menu not recognized ", this.active_menu);
        }
    }

    //---------------------------------------------------------------------------
    change_menu(menu_name: any): void {
        // change the menu to the specified menu
        this.menu_state = "none";
        // clear this just in case as it is rather inconsistently done
        this.text_queue = [];
        this.active_menu = menu_name;
        this.handle_input(null);
    }

    //---------------------------------------------------------------------------
    deactivate_menu(): void {
        this.selected_object = null;
        this.active_menu = "none";
        this.menu_state = "none";
        this.text_queue = [];
    }

    //---------------------------------------------------------------------------
    map_square_menu(key: any): void {

        this.text_queue = [];
        this.text_queue.push("-- Map Square " + this.selected_object.name + " --");
        this.text_queue.push("North: " + (this.selected_object.north !== null ? this.selected_object.north.name : "None"));
        this.text_queue.push("South: " + (this.selected_object.south !== null ? this.selected_object.south.name : "None"));
        this.text_queue.push("West: " + (this.selected_object.west !== null ? this.selected_object.west.name : "None"));
        this.text_queue.push("East: " + (this.selected_object.east !== null ? this.selected_object.east.name : "None"));
        this.text_queue.push("Airport: " + py_str(this.selected_object.airport));
        this.text_queue.push("Rail yard: " + py_str(this.selected_object.rail_yard));
        this.text_queue.push("Town: " + py_str(this.selected_object.town));

        this.text_queue.push("German Units: " + py_str(this.selected_object.german_count));
        this.text_queue.push("Soviet Units: " + py_str(this.selected_object.soviet_count));
        this.text_queue.push("American Units: " + py_str(this.selected_object.american_count));
        this.text_queue.push("Civilians: " + py_str(this.selected_object.civilian_count));

        this.text_queue.push("Esc - back to main menu");

        if ((this.selected_object.german_count + this.selected_object.soviet_count + this.selected_object.american_count + this.selected_object.civilian_count) > 0) {
            this.text_queue.push("1 - Spawn");
            if (key === "1") {
                this.change_menu("spawn");
            }
        }
    }

    //---------------------------------------------------------------------------
    spawn_menu(key: any): void {
        this.text_queue = [];
        this.text_queue.push("Spawn on map " + this.selected_object.name);
        this.text_queue.push("-----------");
        this.text_queue.push("Esc - back to main menu");


        if (this.selected_object.german_count > 0) {
            this.text_queue.push("1 - Spawn German");
            if (key === "1") {
                this.strategic_map.load_world(this.selected_object, "german");
                this.deactivate_menu();
                return;
            }
        }
        if (this.selected_object.soviet_count > 0) {
            this.text_queue.push("2 - Spawn Soviet");
            if (key === "2") {
                this.strategic_map.load_world(this.selected_object, "soviet");
                this.deactivate_menu();
                return;
            }
        }
        if (this.selected_object.american_count > 0) {
            this.text_queue.push("3 - Spawn American");
            if (key === "3") {
                this.strategic_map.load_world(this.selected_object, "american");
                this.deactivate_menu();
                return;
            }
        }
        if (this.selected_object.civilian_count > 0) {
            this.text_queue.push("4 - Spawn Civilian");
            if (key === "4") {
                this.strategic_map.load_world(this.selected_object, "civilian");
                this.deactivate_menu();
                return;
            }
        }
    }

    //---------------------------------------------------------------------------
    start_menu(key: any): void {
        if (this.menu_state === "none") {
            this.text_queue = [];
            this.text_queue.push("Situation Map");
            this.text_queue.push("--- Map Key ---");
            this.text_queue.push("A:Airport");
            this.text_queue.push("R:Rail Yard");
            this.text_queue.push("T:Town");
            this.text_queue.push("Grey Square : German controlled");
            this.text_queue.push("Blue Square : Neutral");
            this.text_queue.push("Red Square : Soviet Controlled");
            this.text_queue.push("-----------");
            this.text_queue.push("[Select a Map Square to spawn on that map.]");
            this.text_queue.push("-----------");

            let conflict = 0;
            for (let i = 0; i < this.strategic_map.map_squares.length; i++) {
                const b = this.strategic_map.map_squares[i];
                if (b.map_control === "contested") {
                    conflict += 1;
                }
            }
            if (conflict > 0) {
                this.text_queue.push(py_str(conflict) + " squares in conflict");
                this.text_queue.push("2 - Auto resolve battles");
                if (key === "2") {
                    this.strategic_map.auto_resolve_battles();
                    this.start_menu("none");
                    return;
                }
            } else {
                this.text_queue.push("1 - Advance time one turn");
                if (key === "1") {
                    this.strategic_map.advance_turn();
                    this.start_menu("none");
                    return;
                }
            }

            this.text_queue.push("3 - Save and exit ");
            if (key === "3") {
                this.strategic_map.save_and_exit_game();
            }
        }
    }

    //---------------------------------------------------------------------------
    update(time_passed_seconds: any): void {

        // make the menu auto close after a period of time
        this.time_since_input += time_passed_seconds;
        if (this.time_since_input > this.max_menu_idle_time && this.active_menu !== "start") {
            this.deactivate_menu();
        }
    }
}

void py_bool;
