/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : battery
 */

import { py_is_float_field, py_mark_float, py_unmark_float } from "../ts_compat/py_runtime.js";

export class AIBattery {
    owner: any;
    max_capacity: number;
    state_of_charge: number;
    voltage: number;
    type: string;
    health: number;

    constructor(owner: any) {
        this.owner = owner;
        // capacity in ampere-hours (Ah)
        this.max_capacity = 55;

        // in ampere-hours (Ah)
        this.state_of_charge = 55;

        this.voltage = 6;

        this.type = "lead-acid";

        // affects max_capacity float 0-1
        this.health = 1;
    }

    // ---------------------------------------------------------------------------
    discharge(amount_ah: number, amount_is_float: boolean = false): void {
        // discharge battery
        // note amount_ah should already be normalized for time_passed
        // max() returns one of its arguments, so the int 0 wins at empty
        // and a float remainder keeps the float type.
        const cur = this.state_of_charge;
        const cur_float = py_is_float_field(this, "state_of_charge") || !Number.isInteger(Number(cur));
        const diff = Number(cur) - Number(amount_ah);
        const diff_float = cur_float || amount_is_float || !Number.isInteger(Number(amount_ah));
        if (diff > 0) {
            this.state_of_charge = diff;
            if (diff_float) {
                py_mark_float(this, "state_of_charge");
            } else {
                py_unmark_float(this, "state_of_charge");
            }
        } else {
            this.state_of_charge = 0;
            py_unmark_float(this, "state_of_charge");
        }
    }

    // ---------------------------------------------------------------------------
    recharge(amount_ah: number, amount_is_float: boolean = false): void {
        // recharge battery
        // note amount_ah should already be normalized for time_passed
        // min() returns the first argument when the two are equal.
        const cur = this.state_of_charge;
        const cur_float = py_is_float_field(this, "state_of_charge") || !Number.isInteger(Number(cur));
        const sum = Number(cur) + Number(amount_ah);
        const sum_float = cur_float || amount_is_float || !Number.isInteger(Number(amount_ah));
        const cap = this.max_capacity * this.health;
        const cap_float = !Number.isInteger(Number(this.health));
        if (sum < cap || sum === cap) {
            this.state_of_charge = sum;
            if (sum_float) {
                py_mark_float(this, "state_of_charge");
            } else {
                py_unmark_float(this, "state_of_charge");
            }
        } else {
            this.state_of_charge = cap;
            if (cap_float) {
                py_mark_float(this, "state_of_charge");
            } else {
                py_unmark_float(this, "state_of_charge");
            }
        }
    }

    // ---------------------------------------------------------------------------
    update(): void {
        // updates battery
        // all logic got moved to subfunctions
    }
}
