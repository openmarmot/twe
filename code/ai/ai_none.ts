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

    update(): void {
        // overrides base update
    }

    handle_event(EVENT: string, event_data: any): void {
        // Earthworks and other static props absorb hits. Projectiles call
        // this on whatever they strike, so a missing handler crashes the shot.
        void EVENT;
        void event_data;
    }
}
