/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : radio
 */

//import built in modules

//import custom packages
import * as world_radio from "../engine/world_radio.js";
import * as math_2d from "../engine/math_2d.js";

export class AIRadio {
    owner: any;
    frequency_range: number[];
    current_frequency: number;
    battery: any;
    transmisson_power_range: number[];
    transmission_power: number;
    volume_range: number[];
    volume: number;
    power_on: boolean;
    signal_strength: number;
    encryption: boolean;
    operational_status: boolean;
    ah_discharge_rate: number;
    receive_queue: any[];
    last_message: string;

    constructor(owner: any) {
        this.owner = owner;

        this.frequency_range = [0, 10];  // [20.0, 60.0] MHz
        this.current_frequency = 0;
        this.battery = null; // option for a single battery
        this.transmisson_power_range = [0, 10];
        this.transmission_power = 5;  // current transmission power
        this.volume_range = [0, 10];
        this.volume = 5;  // Default volume level
        this.power_on = false;  // whenther power is on or off
        this.signal_strength = 0;  // Signal strength of received signal
        this.encryption = false;  // Encryption status
        this.operational_status = true;  // True if functional, False if damaged

        // ampere-hour
        this.ah_discharge_rate = 1.336;

        // this gets popped by radio operators
        this.receive_queue = [];

        // used to prevent echoing
        this.last_message = "";

        // message format is designed to string.split(',')
        // "who you are sending to,who you are,the message,data"
    }

    //---------------------------------------------------------------------------
    receive_message(message: any): void {
        console.log("debug: received message: " + message);
        if (this.power_on) {
            // prevents echos. we don't want to receive our own message
            if (message !== this.last_message) {
                // a set that was never placed in the world (the faction HQ
                // radio sits at the origin) must not leak traffic to anyone
                // standing near that coordinate. a carried or vehicle set does.
                if (this.owner.in_world && this.owner.world.player !== null) {
                    const distance = math_2d.get_distance(this.owner.world_coords, this.owner.world.player.world_coords);
                    const shown = "[radio] " + message;
                    // one line even when several sets near the player all hear it
                    if (distance < (50 * this.volume) && this.owner.world.text_queue.indexOf(shown) === -1) {
                        this.owner.world.text_queue.push(shown);
                        console.log(message);
                    }
                }
                this.receive_queue.push(message);
            }
        }
    }

    //---------------------------------------------------------------------------
    send_message(message: any): void {
        console.log("debug: sent message: " + message);
        if (this.power_on) {
            this.last_message = message;
            world_radio.send_message(this.current_frequency, message);
        }
    }

    //---------------------------------------------------------------------------
    turn_frequency_down(): void {
        if (this.current_frequency > this.frequency_range[0]) {
            this.current_frequency -= 1;
            this.turn_power_on();
        }
    }

    //---------------------------------------------------------------------------
    turn_frequency_up(): void {
        if (this.current_frequency < this.frequency_range[1]) {
            this.current_frequency += 1;
            this.turn_power_on();
        }
    }

    //---------------------------------------------------------------------------
    turn_power_on(): void {
        // reset receive queue
        this.receive_queue = [];
        this.power_on = true;
        world_radio.add_radio(this.current_frequency, this.owner);
    }

    //---------------------------------------------------------------------------
    turn_power_off(): void {
        // reset receive queue
        this.receive_queue = [];
        this.power_on = false;
        world_radio.remove_radio(this.owner);
    }

    //---------------------------------------------------------------------------
    update_electrical_system(): void {

        if (this.battery !== null) {
            if (this.power_on) {
                const time_passed_hours = this.owner.world.time_passed_seconds / 3600;
                this.battery.ai.discharge(this.ah_discharge_rate * time_passed_hours);

                if (this.battery.ai.state_of_charge < 1) {
                    // the method is not called. Python evaluates the reference and drops it.
                    this.turn_power_off;
                }
            }
            this.battery.update();
        }
    }

    //---------------------------------------------------------------------------
    update(): void {

        if (this.power_on) {
            this.update_electrical_system();
        }
    }

    //---------------------------------------------------------------------------
}
