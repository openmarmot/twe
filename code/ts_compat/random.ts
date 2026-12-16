/**
 * Python's random module, for the subset TWE calls, on a CPython 3.12
 * compatible Mersenne Twister.
 *
 * Integer seeds, bools, and str/bytes seeds (version 2: utf-8 plus sha512,
 * then init_by_array) produce the same stream as random.Random in
 * CPython 3.12. seed(None) draws OS entropy and is not reproducible.
 * Non-integer float seeds are rejected: CPython hashes them, and that hash
 * is not implemented here. Pass an int.
 *
 * Module functions (random, randint, choice, ...) share one generator, the
 * same way `import random` does. Random is the class, for an isolated stream.
 *
 * Covered: seed, random, getrandbits, randrange, randint, choice, shuffle,
 * sample (including a PyRange), choices, uniform, gauss.
 * gauss keeps gauss_next and seed() clears it, matching Python.
 */

import { createHash, randomFillSync } from "node:crypto";

import { PyError, PyRange } from "./python_semantics.js";
import * as math from "./math.js";

const N = 624;
const M = 397;
const MATRIX_A = 0x9908b0df;
const UPPER_MASK = 0x80000000;
const LOWER_MASK = 0x7fffffff;

function u32(n: number): number {
    return n >>> 0;
}

function u32mul(a: number, b: number): number {
    const a_lo = a & 0xffff;
    const a_hi = a >>> 16;
    const b_lo = b & 0xffff;
    const b_hi = b >>> 16;
    const mid = a_hi * b_lo + a_lo * b_hi;
    return u32(mid * 65536 + a_lo * b_lo);
}

function int_to_key(n: bigint): number[] {
    if (n < 0n) {
        n = -n;
    }
    if (n === 0n) {
        return [0];
    }
    const key: number[] = [];
    while (n > 0n) {
        key.push(Number(n & 0xffffffffn));
        n >>= 32n;
    }
    return key;
}

function seed_from_bytes(buf: Buffer): bigint {
    const digest = createHash("sha512").update(buf).digest();
    const combined = Buffer.concat([buf, digest]);
    let n = 0n;
    for (const b of combined) {
        n = (n << 8n) | BigInt(b);
    }
    return n;
}

function bit_length(n: number): number {
    let k = 0;
    let x = n;
    while (x > 0) {
        x = Math.floor(x / 2);
        k += 1;
    }
    return k;
}

function bisect_right(a: number[], x: number, lo: number, hi: number): number {
    while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2);
        if (x < a[mid]) {
            hi = mid;
        } else {
            lo = mid + 1;
        }
    }
    return lo;
}

function pop_length(population: any): number {
    if (population instanceof PyRange) {
        return population.length;
    }
    if (population == null || typeof population.length !== "number") {
        throw new PyError("TypeError", "Population must be a sequence");
    }
    return population.length;
}

function pop_item(population: any, i: number): any {
    if (population instanceof PyRange) {
        return population.item(i);
    }
    return population[i];
}

function pop_array(population: any): any[] {
    if (population instanceof PyRange) {
        return population.toArray();
    }
    if (typeof population === "string") {
        return population.split("");
    }
    return Array.prototype.slice.call(population);
}

export class Random {
    mt: Uint32Array;
    index: number;
    gauss_next: number | null;

    constructor(seed?: any) {
        this.mt = new Uint32Array(N);
        this.index = N;
        this.gauss_next = null;
        if (arguments.length === 0) {
            this.seed(null);
        } else {
            this.seed(seed);
        }
    }

    init_genrand(seed: number): void {
        const mt = this.mt;
        mt[0] = u32(seed);
        for (let i = 1; i < N; i++) {
            const x = u32(mt[i - 1] ^ (mt[i - 1] >>> 30));
            mt[i] = u32(u32mul(1812433253, x) + i);
        }
        this.index = N;
    }

    init_by_array(init_key: number[]): void {
        const mt = this.mt;
        this.init_genrand(19650218);
        const key_length = init_key.length;
        let i = 1;
        let j = 0;
        let k = N > key_length ? N : key_length;
        for (; k; k--) {
            const mixed = u32mul(u32(mt[i - 1] ^ (mt[i - 1] >>> 30)), 1664525);
            mt[i] = u32(u32(mt[i] ^ mixed) + init_key[j] + j);
            i += 1;
            j += 1;
            if (i >= N) {
                mt[0] = mt[N - 1];
                i = 1;
            }
            if (j >= key_length) {
                j = 0;
            }
        }
        for (k = N - 1; k; k--) {
            const mixed = u32mul(u32(mt[i - 1] ^ (mt[i - 1] >>> 30)), 1566083941);
            mt[i] = u32(u32(mt[i] ^ mixed) - i);
            i += 1;
            if (i >= N) {
                mt[0] = mt[N - 1];
                i = 1;
            }
        }
        mt[0] = 0x80000000;
    }

    seed(a?: any): void {
        this.gauss_next = null;
        if (a === undefined || a === null) {
            const key = new Uint32Array(N);
            randomFillSync(key);
            this.init_by_array(Array.from(key));
            return;
        }
        if (typeof a === "boolean") {
            this.init_by_array(int_to_key(a ? 1n : 0n));
            return;
        }
        if (typeof a === "number") {
            if (!Number.isInteger(a)) {
                throw new PyError(
                    "TypeError",
                    "non-integer float seeds are not matched to CPython; pass an int"
                );
            }
            this.init_by_array(int_to_key(BigInt(a)));
            return;
        }
        if (typeof a === "bigint") {
            this.init_by_array(int_to_key(a));
            return;
        }
        if (typeof a === "string") {
            this.init_by_array(int_to_key(seed_from_bytes(Buffer.from(a, "utf8"))));
            return;
        }
        if (Buffer.isBuffer(a) || a instanceof Uint8Array) {
            this.init_by_array(int_to_key(seed_from_bytes(Buffer.from(a))));
            return;
        }
        throw new PyError("TypeError", "unsupported seed type");
    }

    genrand_uint32(): number {
        const mt = this.mt;
        let idx = this.index;
        if (idx >= N) {
            let kk = 0;
            for (; kk < N - M; kk++) {
                const y = (mt[kk] & UPPER_MASK) | (mt[kk + 1] & LOWER_MASK);
                const mag = (y & 1) ? MATRIX_A : 0;
                mt[kk] = u32(mt[kk + M] ^ (y >>> 1) ^ mag);
            }
            for (; kk < N - 1; kk++) {
                const y = (mt[kk] & UPPER_MASK) | (mt[kk + 1] & LOWER_MASK);
                const mag = (y & 1) ? MATRIX_A : 0;
                mt[kk] = u32(mt[kk + (M - N)] ^ (y >>> 1) ^ mag);
            }
            const y = (mt[N - 1] & UPPER_MASK) | (mt[0] & LOWER_MASK);
            const mag = (y & 1) ? MATRIX_A : 0;
            mt[N - 1] = u32(mt[M - 1] ^ (y >>> 1) ^ mag);
            idx = 0;
        }
        let y = mt[idx];
        idx += 1;
        this.index = idx;
        y = u32(y ^ (y >>> 11));
        y = u32(y ^ u32((y << 7) & 0x9d2c5680));
        y = u32(y ^ u32((y << 15) & 0xefc60000));
        y = u32(y ^ (y >>> 18));
        return y;
    }

    random(): number {
        const a = this.genrand_uint32() >>> 5;
        const b = this.genrand_uint32() >>> 6;
        return (a * 67108864.0 + b) * (1.0 / 9007199254740992.0);
    }

    getrandbits(k: number): number {
        if (k < 0) {
            throw new PyError("ValueError", "number of bits must be non-negative");
        }
        if (k === 0) {
            return 0;
        }
        if (k <= 32) {
            return this.genrand_uint32() >>> (32 - k);
        }
        const words = Math.floor((k - 1) / 32) + 1;
        let result = 0n;
        let bits_left = k;
        for (let i = 0; i < words; i++) {
            let r = BigInt(this.genrand_uint32());
            if (bits_left < 32) {
                r >>= BigInt(32 - bits_left);
            }
            result |= r << BigInt(i * 32);
            bits_left -= 32;
        }
        return Number(result);
    }

    _randbelow(n: number): number {
        const k = bit_length(n);
        let r = this.getrandbits(k);
        while (r >= n) {
            r = this.getrandbits(k);
        }
        return r;
    }

    randrange(start: number, stop?: number, step?: number): number {
        if (stop === undefined) {
            if (step !== undefined && step !== 1) {
                throw new PyError("TypeError", "Missing a non-None stop argument");
            }
            if (start > 0) {
                return this._randbelow(start);
            }
            throw new PyError("ValueError", "empty range for randrange()");
        }
        const width = stop - start;
        const istep = step === undefined ? 1 : step;
        if (istep === 1) {
            if (width > 0) {
                return start + this._randbelow(width);
            }
            throw new PyError("ValueError", "empty range in randrange(" + start + ", " + stop + ")");
        }
        let n: number;
        if (istep > 0) {
            n = Math.floor((width + istep - 1) / istep);
        } else if (istep < 0) {
            n = Math.floor((width + istep + 1) / istep);
        } else {
            throw new PyError("ValueError", "zero step for randrange()");
        }
        if (n <= 0) {
            throw new PyError("ValueError", "empty range in randrange()");
        }
        return start + istep * this._randbelow(n);
    }

    randint(a: number, b: number): number {
        return this.randrange(a, b + 1);
    }

    choice(seq: any): any {
        const n = pop_length(seq);
        if (!n) {
            throw new PyError("IndexError", "Cannot choose from an empty sequence");
        }
        return pop_item(seq, this._randbelow(n));
    }

    shuffle(x: any[]): void {
        for (let i = x.length - 1; i > 0; i--) {
            const j = this._randbelow(i + 1);
            const tmp = x[i];
            x[i] = x[j];
            x[j] = tmp;
        }
    }

    sample(population: any, k: number): any[] {
        const n = pop_length(population);
        if (!(0 <= k && k <= n)) {
            throw new PyError("ValueError", "Sample larger than population or is negative");
        }
        const result = new Array(k);
        let setsize = 21;
        if (k > 5) {
            setsize += 4 ** Math.ceil(Math.log(k * 3) / Math.log(4));
        }
        if (n <= setsize) {
            const pool = pop_array(population);
            for (let i = 0; i < k; i++) {
                const j = this._randbelow(n - i);
                result[i] = pool[j];
                pool[j] = pool[n - i - 1];
            }
        } else {
            const selected = new Set<number>();
            for (let i = 0; i < k; i++) {
                let j = this._randbelow(n);
                while (selected.has(j)) {
                    j = this._randbelow(n);
                }
                selected.add(j);
                result[i] = pop_item(population, j);
            }
        }
        return result;
    }

    choices(population: any, weights?: number[] | null, cum_weights?: number[] | null, k: number = 1): any[] {
        const n = pop_length(population);
        if (cum_weights == null) {
            if (weights == null) {
                const out = new Array(k);
                const nf = n + 0.0;
                for (let i = 0; i < k; i++) {
                    out[i] = pop_item(population, Math.floor(this.random() * nf));
                }
                return out;
            }
            cum_weights = [];
            let acc = 0;
            for (const w of weights) {
                acc += w;
                cum_weights.push(acc);
            }
        } else if (weights != null) {
            throw new PyError("TypeError", "Cannot specify both weights and cumulative weights");
        }
        if (cum_weights.length !== n) {
            throw new PyError("ValueError", "The number of weights does not match the population");
        }
        const total = cum_weights[cum_weights.length - 1] + 0.0;
        if (total <= 0.0) {
            throw new PyError("ValueError", "Total of weights must be greater than zero");
        }
        if (!Number.isFinite(total)) {
            throw new PyError("ValueError", "Total of weights must be finite");
        }
        const hi = n - 1;
        const out = new Array(k);
        for (let i = 0; i < k; i++) {
            out[i] = pop_item(population, bisect_right(cum_weights, this.random() * total, 0, hi));
        }
        return out;
    }

    uniform(a: number, b: number): number {
        return a + (b - a) * this.random();
    }

    gauss(mu: number = 0.0, sigma: number = 1.0): number {
        let z = this.gauss_next;
        this.gauss_next = null;
        if (z === null) {
            const x2pi = this.random() * math.tau;
            const g2rad = math.sqrt(-2.0 * math.log(1.0 - this.random()));
            z = math.cos(x2pi) * g2rad;
            this.gauss_next = math.sin(x2pi) * g2rad;
        }
        return mu + z * sigma;
    }
}

const _inst = new Random();

export function seed(a?: any): void {
    if (arguments.length === 0) {
        _inst.seed(null);
    } else {
        _inst.seed(a);
    }
}

export function random(): number {
    return _inst.random();
}

export function getrandbits(k: number): number {
    return _inst.getrandbits(k);
}

export function randrange(start: number, stop?: number, step?: number): number {
    return _inst.randrange(start, stop, step);
}

export function randint(a: number, b: number): number {
    return _inst.randint(a, b);
}

export function choice(seq: any): any {
    return _inst.choice(seq);
}

export function shuffle(x: any[]): void {
    _inst.shuffle(x);
}

export function sample(population: any, k: number): any[] {
    return _inst.sample(population, k);
}

export function choices(population: any, weights?: number[] | null, cum_weights?: number[] | null, k: number = 1): any[] {
    return _inst.choices(population, weights, cum_weights, k);
}

export function uniform(a: number, b: number): number {
    return _inst.uniform(a, b);
}

export function gauss(mu?: number, sigma?: number): number {
    return _inst.gauss(mu, sigma);
}
