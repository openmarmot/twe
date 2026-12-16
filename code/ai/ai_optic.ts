/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : optic
 */

import { PyError } from "../ts_compat/python_semantics.js";

export class AIOptic {
    owner: any;
    magnification: number;
    field_of_view: number;
    optical_quality: number;
    close_range_penalty: number;

    constructor(owner: any) {
        // - name: string
        // - magnification: float (e.g. 2.5, 4.0)
        // - field_of_view: float in degrees (wider = faster acquisition at close range, if you add that later)
        // - optical_quality: float (1.0 = average WWII, >1.0 = Zeiss-level clarity/coatings, <1.0 = inferior)
        // - close_range_penalty: float degrees of extra angular error at very close range (<300m) for high-mag optics
        //     (optional realism: high-mag sights can feel "tunneled" up close)
        this.owner = owner;
        this.magnification = 0;
        this.field_of_view = 0;
        this.optical_quality = 0;
        this.close_range_penalty = 0;
    }

    // ---------------------------------------------------------------------------
    get_effective_power(): number {
        // Higher = better long-range precision (combines mag + quality)
        return this.magnification * this.optical_quality;
    }

    // ---------------------------------------------------------------------------
    get_dispersion_multiplier(distance: number): number {
        // Optics primarily help at longer ranges. Returns a multiplier <1.0 for good optics.
        if (distance < 500) {
            // Close range: high-mag optics can slightly hurt due to narrow FOV/tunnel vision
            return 1.0 + (this.close_range_penalty * (4.0 / Math.max(1.0, this.magnification)));
        }

        // Long range: scale reduction by effective power (tune the 3.0 denominator for balance)
        const effective_power = this.get_effective_power();
        // NOTE: see issue #244. Zero magnification and quality at 500m or more divides by zero.
        // Python raises ZeroDivisionError when magnification and quality are still 0.
        if (effective_power === 0) {
            throw new PyError("ZeroDivisionError", "float division by zero");
        }
        return Math.max(0.5, 3.0 / effective_power); // Good optics (eff ~3.5+) get ~0.85x or better
    }
}
