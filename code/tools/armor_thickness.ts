/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : calculate effective armor thickness
 * follows the formula from engine/penetration_calculator
 *
 * remember for armor
 * 0 - vertical. no slope. no advantage to effective armor
 * 90 - full slope. (impossible)
 * the closer to 90 the more effective armor you get as the shell has
 * to travel through more armor place to pierce through
 */

import { pathToFileURL } from "node:url";

import * as math from "../ts_compat/math.js";
import { py_round, PyError } from "../ts_compat/python_semantics.js";
import { py_float } from "../ts_compat/py_runtime.js";

// Python float() prints whole numbers as "20.0". JS String(20) is "20".
function float_str(value: number): string {
    if (Object.is(value, -0)) {
        return "-0.0";
    }
    if (Number.isNaN(value)) {
        return "nan";
    }
    if (value === Infinity) {
        return "inf";
    }
    if (value === -Infinity) {
        return "-inf";
    }
    if (Number.isInteger(value)) {
        return value.toString() + ".0";
    }
    return String(value);
}

export function effective_armor_thickness(armor_thickness: number, armor_slope: number): number {
    return armor_thickness / math.cos(math.radians(armor_slope));
}

// The Python file runs at import. This runs only when the file is the
// program, so a test can import the formula without exiting the process.
export function main(argv: string[]): void {
    // Check if correct number of arguments are provided
    if (argv.length !== 3) {
        console.log("Usage: node ts_build/code/tools/armor_thickness.js armor_thickness armor_slope");
        process.exit(1);
    }

    // Get the parameters
    let armor_thickness: number;
    let armor_slope: number;
    let parsed = false;
    try {
        armor_thickness = py_float(argv[1]);
        armor_slope = py_float(argv[2]);
        parsed = true;
    } catch (err) {
        if (err instanceof PyError && err.kind === "ValueError") {
            console.log("Parameters must be numbers");
        } else {
            throw err;
        }
    }

    // A failed float() does not return. Python then raises NameError.
    if (!parsed) {
        throw new ReferenceError("name 'armor_thickness' is not defined");
    }

    const effective_thickness = armor_thickness / (math.cos(math.radians(armor_slope)));

    console.log("armor thickness: " + float_str(armor_thickness));
    console.log("armor slope: " + float_str(armor_slope));
    console.log("effective armor thickness: " + float_str(py_round(effective_thickness, 2)));
}

const invoked = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (invoked) {
    // Node's argv is [node, script, ...]. Python's argv is [script, ...].
    main(process.argv.slice(1));
}
