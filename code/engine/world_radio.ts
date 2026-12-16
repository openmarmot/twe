/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : handles the radio simulation
 */

import * as log from "./log.js";

void log;

// this gets wiped on world.init to prevent stale objects from previous worlds
export let channels: Record<string, any[]> = {};
// key : frequency
// value : [] array of radios

// ---------------------------------------------------------------------------
export function add_radio(frequency: any, radio: any): void {
    // add a radio to the correct frequency channel
    // this is called by ai_radio
    remove_radio(radio);
    if (Object.prototype.hasOwnProperty.call(channels, frequency)) {
        channels[frequency].push(radio);
    } else {
        channels[frequency] = [radio];
    }
}

// ---------------------------------------------------------------------------
export function remove_radio(radio: any): void {
    // remove a radio from all channels
    // this is called by ai_radio
    for (const key of Object.keys(channels)) {
        const r = channels[key];
        const idx = r.indexOf(radio);
        if (idx !== -1) {
            r.splice(idx, 1);
        }
    }
}

// ---------------------------------------------------------------------------
export function reset_world_radio(): void {
    // reset to defaults
    // used when doing world.init so there are no old radio references
    channels = {};
}

// ---------------------------------------------------------------------------
export function send_message(frequency: any, message: any): void {
    // frequency : should match a ai_faction_tactical frequency
    // message : just a string (?)
    // add the message to the channel
    const radios = channels[frequency];
    for (const b of radios) {
        b.ai.receive_message(message);
    }
}
