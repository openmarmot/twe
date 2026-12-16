/**
 * Python language semantics the port has to keep.
 *
 * Documented in code/PORTING_TS.md. Import these instead of using the
 * JavaScript operator when the Python meaning differs.
 *
 *   py_round     Python round (banker's / half-even). round(x, ndigits)
 *                follows CPython's decimal rounding of the exact float.
 *                Values clearly away from a halfway tie use a double
 *                multiply and divide. Near ties, huge magnitudes, and
 *                ndigits outside 0..15 use the exact BigInt path.
 *                py_round_int matches round(x) with ndigits omitted, which
 *                is a different code path in CPython (binary half-even)
 *                and already stays on doubles.
 *   py_mod       Python %. The sign follows the divisor. (-5) % 3 == 1.
 *   py_floordiv  Python //. Floor toward -infinity. (-5) // 2 == -3.
 *   py_int       Python int(): truncates toward zero. py_try_int is the
 *                try/except (TypeError, ValueError) pattern used in the game.
 *   py_bool      Python truthiness for None, False, 0, "", [], {}, and
 *                class instances (instances stay true even with no fields).
 *   dict_get     dict.get. Missing key returns the default. A stored null
 *                is returned, it does not fall through to the default.
 *   dict_has     `key in mapping` for string/number keys. null/undefined
 *                keys are treated as missing (this code does not use None keys).
 *   py_range     a small Python range(). random.sample can index it
 *                without building a giant list.
 */

export class PyError extends Error {
    kind: string;
    constructor(kind: string, message: string) {
        super(message);
        this.kind = kind;
        this.name = kind;
    }
}

function u64_bits(abs: number): bigint {
    const buf = new ArrayBuffer(8);
    const view = new DataView(buf);
    view.setFloat64(0, abs, true);
    return view.getBigUint64(0, true);
}

function decompose(abs: number): [bigint, number] {
    const bits = u64_bits(abs);
    const exponent = Number((bits >> 52n) & 0x7ffn);
    const mantissa = bits & ((1n << 52n) - 1n);
    if (exponent === 0) {
        return [mantissa, -1022 - 52];
    }
    return [mantissa | (1n << 52n), exponent - 1023 - 52];
}

function div_round_half_even(numer: bigint, denom: bigint): bigint {
    const q = numer / denom;
    const r = numer % denom;
    const twice = r * 2n;
    if (twice > denom || (twice === denom && (q & 1n) === 1n)) {
        return q + 1n;
    }
    return q;
}

function c_round_half_away(y: number): number {
    if (y >= 0) {
        return Math.floor(y + 0.5);
    }
    return -Math.floor(-y + 0.5);
}

export function py_round_int(x: number): number {
    // CPython round(x) with ndigits omitted: C round half away from zero,
    // then an exact binary halfway (.5) goes to even. Doubles only.
    if (!Number.isFinite(x)) {
        return x;
    }
    let z = c_round_half_away(x);
    if (Math.abs(x - z) === 0.5) {
        z = 2.0 * c_round_half_away(x / 2.0);
    }
    return z;
}

// 10**n for n = 0..15. All of these are exact doubles (5**n fits in 53 bits).
const POW10 = [
    1, 10, 100, 1000, 10000, 100000, 1000000, 10000000,
    100000000, 1000000000, 10000000000, 100000000000,
    1000000000000, 10000000000000, 100000000000000, 1000000000000000,
];

// Above this, a double multiply can move the scaled value by more than the
// tie slack, so the exact path is required. Per-frame rounds (coords, 2 decimals)
// stay well under it.
const FAST_MAG_LIMIT = 1e8;
const TIE_SLACK = 1e-6;

export function py_round_exact(x: number, ndigits: number): number {
    if (!Number.isFinite(x)) {
        return x;
    }
    const negative = x < 0 || Object.is(x, -0);
    const ax = Math.abs(x);
    if (ax === 0) {
        return negative ? -0 : 0;
    }
    const pair = decompose(ax);
    const sig = pair[0];
    const exp2 = pair[1];
    if (ndigits >= 0) {
        const e2 = exp2 + ndigits;
        const numer = sig * (5n ** BigInt(ndigits));
        if (e2 >= 0) {
            return negative ? -ax : ax;
        }
        const rounded = div_round_half_even(numer, 1n << BigInt(-e2));
        const mag = Number(rounded) / (10 ** ndigits);
        return negative ? -mag : mag;
    }
    const d = -ndigits;
    const e2 = exp2 - d;
    const denom5 = 5n ** BigInt(d);
    let rounded: bigint;
    if (e2 >= 0) {
        rounded = div_round_half_even(sig << BigInt(e2), denom5);
    } else {
        rounded = div_round_half_even(sig, denom5 << BigInt(-e2));
    }
    const mag = Number(rounded) * (10 ** d);
    return negative ? -mag : mag;
}

export function py_round(x: number, ndigits: number): number {
    if (!Number.isFinite(x)) {
        return x;
    }
    if ((ndigits | 0) === ndigits && ndigits >= 0 && ndigits <= 15) {
        const scale = POW10[ndigits];
        const y = x * scale;
        const ay = Math.abs(y);
        if (Number.isFinite(y) && ay < FAST_MAG_LIMIT) {
            const frac = ay - Math.floor(ay);
            if (Math.abs(frac - 0.5) > TIE_SLACK) {
                const rounded = Math.floor(ay + 0.5);
                const mag = rounded / scale;
                if (x < 0 || Object.is(x, -0)) {
                    return mag === 0 ? -0 : -mag;
                }
                return mag;
            }
        }
    }
    return py_round_exact(x, ndigits);
}

export function py_mod(a: number, b: number): number {
    const r = a % b;
    if (r !== 0 && (r < 0) !== (b < 0)) {
        return r + b;
    }
    return r;
}

export function py_floordiv(a: number, b: number): number {
    return Math.floor(a / b);
}

export function py_int(value: any): number {
    if (typeof value === "boolean") {
        return value ? 1 : 0;
    }
    if (typeof value === "number") {
        if (!Number.isFinite(value)) {
            throw new PyError("ValueError", "cannot convert " + value + " to int");
        }
        const truncated = value < 0 ? Math.ceil(value) : Math.floor(value);
        // Python int(-0.1) is 0, not -0.
        return truncated === 0 ? 0 : truncated;
    }
    if (typeof value === "bigint") {
        return Number(value);
    }
    if (typeof value === "string") {
        const s = value.trim();
        if (!/^[+-]?\d+$/.test(s)) {
            throw new PyError("ValueError", "invalid literal for int(): " + value);
        }
        return parseInt(s, 10);
    }
    throw new PyError("TypeError", "int() argument must be a string or a number");
}

export function py_try_int(value: any, fallback: number = 0): number {
    try {
        return py_int(value);
    } catch (err) {
        if (err instanceof PyError && (err.kind === "TypeError" || err.kind === "ValueError")) {
            return fallback;
        }
        throw err;
    }
}

const HAS_OWN = Object.prototype.hasOwnProperty;

export function py_bool(value: any): boolean {
    // typeof first. Booleans, numbers, and strings are the common case.
    // NaN is truthy in Python. -0 is falsy, and -0 === 0 in JavaScript.
    const kind = typeof value;
    if (kind === "boolean") {
        return value;
    }
    if (kind === "number") {
        return value !== 0;
    }
    if (kind === "string") {
        return value.length !== 0;
    }
    if (kind !== "object") {
        return value != null;
    }
    if (value === null) {
        return false;
    }
    if (Array.isArray(value)) {
        return value.length !== 0;
    }
    if (value instanceof Map || value instanceof Set) {
        return value.size !== 0;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
        for (const key in value) {
            if (HAS_OWN.call(value, key)) {
                return true;
            }
        }
        return false;
    }
    // Class instances stay true even with no fields.
    return true;
}

export function dict_get(obj: any, key: any, default_value: any = null): any {
    if (obj == null) {
        return default_value;
    }
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
        return obj[key];
    }
    return default_value;
}

export function dict_has(obj: any, key: any): boolean {
    if (obj == null || key == null) {
        return false;
    }
    return Object.prototype.hasOwnProperty.call(obj, key);
}

export class PyRange {
    start: number;
    stop: number;
    step: number;
    length: number;

    constructor(start: number, stop: number, step: number) {
        if (step === 0) {
            throw new PyError("ValueError", "range() arg 3 must not be zero");
        }
        this.start = start;
        this.stop = stop;
        this.step = step;
        if (step > 0 && start < stop) {
            this.length = Math.floor((stop - start - 1) / step) + 1;
        } else if (step < 0 && start > stop) {
            this.length = Math.floor((start - stop - 1) / (-step)) + 1;
        } else {
            this.length = 0;
        }
    }

    item(i: number): number {
        if (i < 0) {
            i += this.length;
        }
        if (i < 0 || i >= this.length) {
            throw new PyError("IndexError", "range object index out of range");
        }
        return this.start + i * this.step;
    }

    toArray(): number[] {
        const out = new Array(this.length);
        for (let i = 0; i < this.length; i++) {
            out[i] = this.start + i * this.step;
        }
        return out;
    }
}

export function py_range(start: number, stop?: number, step?: number): PyRange {
    if (stop === undefined) {
        return new PyRange(0, start, 1);
    }
    return new PyRange(start, stop, step === undefined ? 1 : step);
}
