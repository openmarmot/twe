/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : battery
 */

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
    discharge(amount_ah: number): void {
        // discharge battery
        // note amount_ah should already be normalized for time_passed
        this.state_of_charge = Math.max(0, this.state_of_charge - amount_ah);
    }

    // ---------------------------------------------------------------------------
    recharge(amount_ah: number): void {
        // recharge battery
        // note amount_ah should already be normalized for time_passed
        this.state_of_charge = Math.min(this.state_of_charge + amount_ah, this.max_capacity * this.health);
    }

    // ---------------------------------------------------------------------------
    update(): void {
        // updates battery
        // all logic got moved to subfunctions
    }
}
