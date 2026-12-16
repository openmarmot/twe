/**
 * The slice of Python's math module this port uses.
 * Names match Python so a ported file can `import * as math`.
 * sin/cos/sqrt go to the JS Math libm. Results can differ from CPython
 * in the last bits. Parity tests allow a small float tolerance for that.
 */

export const pi = Math.PI;
export const tau = Math.PI * 2;
export const e = Math.E;

export function sqrt(x: number): number {
    return Math.sqrt(x);
}

export function sin(x: number): number {
    return Math.sin(x);
}

export function cos(x: number): number {
    return Math.cos(x);
}

export function floor(x: number): number {
    return Math.floor(x);
}

export function ceil(x: number): number {
    return Math.ceil(x);
}

export function atan2(y: number, x: number): number {
    return Math.atan2(y, x);
}

export function radians(deg: number): number {
    return deg * (Math.PI / 180);
}

export function degrees(rad: number): number {
    return rad * (180 / Math.PI);
}

export function log(x: number, base?: number): number {
    if (base === undefined) {
        return Math.log(x);
    }
    return Math.log(x) / Math.log(base);
}
