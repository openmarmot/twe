/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes :
 */

export class AIConsumable {
    owner: any;
    health_effect: number;
    hunger_effect: number;
    thirst_effect: number;
    fatigue_effect: number;
    spoiled: boolean;

    constructor(owner: any) {
        this.owner = owner;

        // positive or negative. will be added to corresponding attribute
        this.health_effect = 0;
        this.hunger_effect = 0;
        this.thirst_effect = 0;
        this.fatigue_effect = 0;
        this.spoiled = false;
    }

    // ---------------------------------------------------------------------------
    update(): void {
        // overrides base update
    }
}
