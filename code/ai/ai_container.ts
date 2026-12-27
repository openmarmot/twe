/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : not sure this is needed
 */

import { copy } from "../ts_compat/copy.js";
import { py_round } from "../ts_compat/python_semantics.js";

export class AIContainer {
    owner: any;
    inventory: any[];
    inventory_version: number;
    contaminated: boolean;
    self_sealing: boolean;
    punctured: boolean;
    container_integrity: number;

    constructor(owner: any) {
        this.owner = owner;

        this.inventory = [];
        this.inventory_version = 0;

        // contaminated if liquid_type isn't the same as what is added
        this.contaminated = false;

        // self sealing fuel tanks should be relatively uncommon
        this.self_sealing = false;

        this.punctured = false;

        // 1 is fully intact, 0 is full of holes
        this.container_integrity = 1;
    }

    // ---------------------------------------------------------------------------
    update(): void {
        // overrides base update

        // if puctured apply leak to liquid contents
        if (this.punctured) {
            for (const b of this.inventory) {
                if (b.is_liquid) {
                    if (b.volume > 0) {
                        const leak_rate = 1 - this.container_integrity;
                        const fractional_loss = b.volume * leak_rate * this.owner.world.time_passed_seconds;
                        const min_leak_rate = 0.5; // Fixed L/s baseline (tune this; e.g., 1.0 for faster)
                        const fixed_loss = min_leak_rate * this.owner.world.time_passed_seconds;
                        const loss = Math.max(fractional_loss, fixed_loss); // Use the larger of fractional or fixed
                        b.volume = Math.max(0, py_round(b.volume - loss, 2)); // Clamp to avoid negative
                    }
                }
            }
        }

        // check if contaminated
        if (!this.contaminated) {
            let liquid = false;
            let liquid_count = 0;
            let solid = false;
            for (const b of this.inventory) {
                if (b.is_liquid) {
                    liquid = true;
                    liquid_count += 1;
                } else if (b.is_solid) {
                    solid = true;
                }
            }

            if (liquid_count > 1) {
                this.contaminated = true;
            }
            if (liquid === true && solid === true) {
                this.contaminated = true;
            }

            // apply contamination to inventory objects
            if (this.contaminated) {
                // pass
            }
        }
    }

    // ---------------------------------------------------------------------------
    event_add_inventory(event_data: any): void {

        // merge liquids
        if (event_data.is_liquid) {
            let existing_liquid = null;
            for (const b of this.inventory) {
                if (b.name === event_data.name) {
                    existing_liquid = b;
                    break;
                }
            }

            if (existing_liquid === null) {
                // no existing liquid so just add the new liquid
                this.inventory.push(event_data);
                this.inventory_version += 1;
            } else {
                // combine them
                existing_liquid.volume += event_data.volume;
            }

        } else {
            this.inventory.push(event_data);
            this.inventory_version += 1;
        }
    }

    // ---------------------------------------------------------------------------
    event_remove_inventory(event_data: any): void {

        if (this.inventory.indexOf(event_data) !== -1) {

            // make sure the obj world_coords reflect the obj that had it in inventory
            event_data.world_coords = copy(this.owner.world_coords);

            const idx = this.inventory.indexOf(event_data);
            this.inventory.splice(idx, 1);
            this.inventory_version += 1;
        }
    }

    // ---------------------------------------------------------------------------
    handle_event(event: string, event_data: any): void {
        // overrides base handle_event
        // event - text describing event
        // event_data - most likely a world_object but could be anything

        if (event === "add_inventory") {
            this.event_add_inventory(event_data);
        } else if (event === "remove_inventory") {
            this.event_remove_inventory(event_data);
        } else {
            console.log("Error: " + this.owner.name + " cannot handle event " + event);
        }
    }
}
