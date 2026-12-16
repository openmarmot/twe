/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : the ai_human code for operating a radio
 */

// import built in modules

// import custom modules


export class AIHumanRadioOperator {
    owner: any;

    constructor(owner: any) {
        this.owner = owner;
    }

    //---------------------------------------------------------------------------
    get_radio(): any {
        // get the radio object that we are using
        if (this.owner.ai.in_vehicle()) {
            const vehicle = this.owner.ai.memory["task_vehicle_crew"]["vehicle_role"].vehicle;
            return vehicle.ai.radio;
        }

        // we must be on foot
        if (this.owner.ai.large_pickup) {
            if (this.owner.ai.large_pickup.is_radio) {
                return this.owner.ai.large_pickup;
            }
        }

        return null;
    }

    //---------------------------------------------------------------------------
    send_message(message: any): void {
        // send a radio message
        // message is a string in the format from ai_radio.py
        const radio = this.get_radio();
        if (radio) {
            const frequency = this.owner.ai.squad.faction_tactical.radio_frequency;
            this.turn_on_and_tune_radio(radio, frequency);

            radio.ai.send_message(message);
        }
    }

    //---------------------------------------------------------------------------
    turn_on_and_tune_radio(radio: any, frequency: any): void {
        // turn on and tune radio to the given frequency

        if (radio.ai.power_on === false || radio.ai.current_frequency !== frequency) {
            radio.ai.frequency = frequency;
            radio.ai.turn_power_on();
        }
    }

    //---------------------------------------------------------------------------
    update(): void {

        const radio = this.get_radio();

        if (radio === null) {
            return;
        }

        this.turn_on_and_tune_radio(radio, this.owner.ai.squad.faction_tactical.radio_frequency);

        // process recieve queue


    }
}
