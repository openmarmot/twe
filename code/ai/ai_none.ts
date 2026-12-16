/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : default ai class for objects that don't use AI
 */

export class AINone {
    owner: any;

    constructor(owner: any) {
        this.owner = owner;
    }

    // ---------------------------------------------------------------------------
    update(): void {
        // overrides base update
    }
}
