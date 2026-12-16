/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : represents an engine. (car engine, jet engine, etc)
 */

//import built in modules

//import custom packages
import * as math_2d from "../engine/math_2d.js";

void math_2d;

export class AIEngine {
    owner: any;
    internal_combustion: boolean;
    fuel_type: any[];
    exhaust_position_offset: number[];
    fuel_consumption_rate: number;
    idle_fuel_consumption_rate: number;
    fuel_consumed: number;
    fuel_reservoir: number;
    engine_on: boolean;
    max_engine_force: number;
    throttle_control: number;
    damaged: boolean;

    constructor(owner: any) {
        this.owner = owner;

        // internal combustion engine
        this.internal_combustion = true;

        // list of acceptable fuels
        this.fuel_type = [];

        // this is going to be vehicle specific
        this.exhaust_position_offset = [0, 0];

        // fuel consumptuion as liters per second
        this.fuel_consumption_rate = 0.003;

        // idle fuel consumption rate when throttle is at zero
        this.idle_fuel_consumption_rate = 0.001;

        // amount of fuel the engine has consumed
        // vehicle uses this to pull fuel from the fuel tanks
        // vehicle will zero out when it pulls fuel
        this.fuel_consumed = 0;

        // amount of fuel the engine has internally (L)
        // basically the amount it can burn before running dry if not hooked up to a tank
        this.fuel_reservoir = 0.1;

        // bool. is the engine on or off ?
        this.engine_on = false;

        // engine force in watts
        // engine_force = (horsepower * 745.7) / 0.7375
        // 1 hp = 745.7 Watts
        this.max_engine_force = 0;

        // basically controls rpm and fuel flow 0=no power 1= max power
        // once the mechanism is in place to control this it should start at 0.
        // if its at 0 and the engine is on, the engine should choke and die
        this.throttle_control = 1;

        this.damaged = false;
    }

    //---------------------------------------------------------------------------
    consume_fuel(): void {
        if (this.engine_on) {
            if (this.throttle_control > 0) {
                this.fuel_consumed += this.fuel_consumption_rate * this.throttle_control * this.owner.world.time_passed_seconds;
            } else {
                this.fuel_consumed += this.idle_fuel_consumption_rate * this.owner.world.time_passed_seconds;
            }

            if (this.fuel_consumed > this.fuel_reservoir) {
                // we are now out of fuel
                this.engine_on = false;
            }
        }
    }

    //---------------------------------------------------------------------------
    update(): void {
        //  overrides base update

        // probably excessive to run this every update. could add up fuel usage
        // and run it randomly instead
        if (this.internal_combustion) {
            this.consume_fuel();
        }
    }

    //---------------------------------------------------------------------------
}
