/**
 * Runtime helpers for the 1:1 Python port.
 *
 * These are not a translation of a .py file. They cover the Python
 * operations that show up once the modules stop being pure functions:
 * truthiness, dict/list equality, object and tuple dict keys, slices,
 * and print formatting. See code/PORTING_TS.md.
 */

import { dict_has, py_round, PyError } from "./python_semantics.js";

export { PyError, py_round };

const HAS_OWN = Object.prototype.hasOwnProperty;
const PLAIN_OBJECT = Object.prototype;

export function py_bool(value: any): boolean {
    // typeof first so a boolean or a number never pays for instanceof.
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
    if (value instanceof PyDict) {
        return value.size !== 0;
    }
    if (value instanceof Map || value instanceof Set) {
        return value.size !== 0;
    }
    const proto = Object.getPrototypeOf(value);
    if (proto === PLAIN_OBJECT || proto === null) {
        for (const key in value) {
            if (HAS_OWN.call(value, key)) {
                return true;
            }
        }
        return false;
    }
    return true;
}

export function py_not(value: any): boolean {
    return !py_bool(value);
}

// `a and b` returns a when a is falsy. Callers that need short-circuit
// emit a ternary instead of calling this with both sides already evaluated.
export function py_and(a: any, b: any): any {
    return py_bool(a) ? b : a;
}

export function py_or(a: any, b: any): any {
    return py_bool(a) ? a : b;
}

export function py_eq(a: any, b: any): boolean {
    if (a === b) {
        return true;
    }
    if (typeof a === "boolean" || typeof b === "boolean") {
        const an = a === true ? 1 : a === false ? 0 : a;
        const bn = b === true ? 1 : b === false ? 0 : b;
        if (typeof an === "number" && typeof bn === "number") {
            return an === bn;
        }
        return false;
    }
    if (typeof a === "number" && typeof b === "number") {
        return a === b;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length !== b.length) {
            return false;
        }
        for (let i = 0; i < a.length; i++) {
            if (!py_eq(a[i], b[i])) {
                return false;
            }
        }
        return true;
    }
    return false;
}

export function py_cmp(a: any, b: any): number {
    if (Array.isArray(a) && Array.isArray(b)) {
        const n = a.length < b.length ? a.length : b.length;
        for (let i = 0; i < n; i++) {
            const c = py_cmp(a[i], b[i]);
            if (c !== 0) {
                return c;
            }
        }
        return a.length - b.length;
    }
    const an = a === true ? 1 : a === false ? 0 : a;
    const bn = b === true ? 1 : b === false ? 0 : b;
    if (an < bn) {
        return -1;
    }
    if (an > bn) {
        return 1;
    }
    return 0;
}

function key_eq(a: any, b: any): boolean {
    if (a === b) {
        return true;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
        return py_eq(a, b);
    }
    if (typeof a === "number" || typeof a === "string" || typeof a === "boolean") {
        return py_eq(a, b);
    }
    return false;
}

// Python dict that keeps object identity keys and tuple (array) keys.
// Plain objects cannot. Insertion order matches CPython 3.7+.
export class PyDict {
    _keys: any[];
    _vals: any[];

    constructor() {
        this._keys = [];
        this._vals = [];
    }

    get size(): number {
        return this._keys.length;
    }

    _find(key: any): number {
        for (let i = 0; i < this._keys.length; i++) {
            if (key_eq(this._keys[i], key)) {
                return i;
            }
        }
        return -1;
    }

    has(key: any): boolean {
        return this._find(key) !== -1;
    }

    get(key: any, default_value: any = undefined): any {
        const i = this._find(key);
        if (i === -1) {
            return default_value;
        }
        return this._vals[i];
    }

    set(key: any, value: any): void {
        const i = this._find(key);
        if (i === -1) {
            this._keys.push(key);
            this._vals.push(value);
        } else {
            this._vals[i] = value;
        }
    }

    delete(key: any): boolean {
        const i = this._find(key);
        if (i === -1) {
            return false;
        }
        this._keys.splice(i, 1);
        this._vals.splice(i, 1);
        return true;
    }

    keys(): any[] {
        return this._keys.slice();
    }

    values(): any[] {
        return this._vals.slice();
    }

    items(): any[] {
        const out = [];
        for (let i = 0; i < this._keys.length; i++) {
            out.push([this._keys[i], this._vals[i]]);
        }
        return out;
    }
}

export function py_is_dict(value: any): boolean {
    if (value instanceof PyDict || value instanceof Map) {
        return true;
    }
    if (value == null || typeof value !== "object") {
        return false;
    }
    if (Array.isArray(value)) {
        return false;
    }
    const proto = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}

export function py_in(container: any, key: any): boolean {
    if (container == null) {
        throw new PyError("TypeError", "argument of type 'NoneType' is not iterable");
    }
    if (typeof container === "string") {
        return container.indexOf(String(key)) !== -1;
    }
    if (Array.isArray(container)) {
        for (const item of container) {
            if (py_eq(item, key)) {
                return true;
            }
        }
        return false;
    }
    if (container instanceof PyDict || container instanceof Map || container instanceof Set) {
        return container.has(key);
    }
    if (typeof container === "object") {
        return dict_has(container, key);
    }
    throw new PyError("TypeError", "argument is not iterable");
}

export function py_len(value: any): number {
    if (value == null) {
        throw new PyError("TypeError", "object of type 'NoneType' has no len()");
    }
    if (typeof value === "string" || Array.isArray(value)) {
        return value.length;
    }
    if (value instanceof Uint8Array) {
        return value.length;
    }
    if (value instanceof PyDict || value instanceof Map || value instanceof Set) {
        return value.size;
    }
    if (typeof value === "object") {
        return Object.keys(value).length;
    }
    throw new PyError("TypeError", "object has no len()");
}

export function py_iter(value: any): any[] {
    if (value == null) {
        throw new PyError("TypeError", "'NoneType' object is not iterable");
    }
    if (typeof value === "string") {
        return value.split("");
    }
    if (Array.isArray(value)) {
        return value;
    }
    if (value instanceof PyDict) {
        return value.keys();
    }
    if (value instanceof Map) {
        return Array.from(value.keys());
    }
    if (value instanceof Set) {
        return Array.from(value.values());
    }
    if (typeof value === "object") {
        return Object.keys(value);
    }
    throw new PyError("TypeError", "object is not iterable");
}

export function py_list(value: any): any[] {
    if (Array.isArray(value)) {
        return value.slice();
    }
    if (typeof value === "string") {
        return value.split("");
    }
    return py_iter(value).slice();
}

function normalize_index(n: number, index: number): number {
    if (index < 0) {
        return n + index;
    }
    return index;
}

export function py_get(obj: any, key: any): any {
    // String keys on plain objects and class fields are the hot path
    // (memory dicts). Own-property lookup returns before PyDict/Map.
    if (typeof key === "string") {
        if (obj !== null && typeof obj === "object") {
            if (!Array.isArray(obj)) {
                if (HAS_OWN.call(obj, key)) {
                    return obj[key];
                }
                if (obj instanceof PyDict || obj instanceof Map) {
                    if (!obj.has(key)) {
                        throw new PyError("KeyError", String(key));
                    }
                    return obj.get(key);
                }
                throw new PyError("KeyError", String(key));
            }
            throw new PyError("TypeError", "list indices must be integers");
        }
        if (typeof obj === "string") {
            throw new PyError("TypeError", "string indices must be integers");
        }
        throw new PyError("TypeError", "'NoneType' object is not subscriptable");
    }
    if (typeof obj === "string") {
        if (typeof key !== "number") {
            throw new PyError("TypeError", "string indices must be integers");
        }
        const i = normalize_index(obj.length, key);
        if (i < 0 || i >= obj.length) {
            throw new PyError("IndexError", "string index out of range");
        }
        return obj[i];
    }
    if (Array.isArray(obj) || obj instanceof Uint8Array) {
        if (typeof key !== "number") {
            throw new PyError("TypeError", "list indices must be integers");
        }
        const i = normalize_index(obj.length, key);
        if (i < 0 || i >= obj.length) {
            throw new PyError("IndexError", "list index out of range");
        }
        return obj[i];
    }
    if (obj instanceof PyDict || obj instanceof Map) {
        if (!obj.has(key)) {
            throw new PyError("KeyError", String(key));
        }
        return obj.get(key);
    }
    if (obj == null) {
        throw new PyError("TypeError", "'NoneType' object is not subscriptable");
    }
    if (typeof obj === "object") {
        if (HAS_OWN.call(obj, key)) {
            return obj[key];
        }
        throw new PyError("KeyError", String(key));
    }
    throw new PyError("TypeError", "object is not subscriptable");
}

export function py_set(obj: any, key: any, value: any): void {
    // Plain-object string keys (memory writes) assign directly.
    if (typeof key === "string" && obj !== null && typeof obj === "object" && !Array.isArray(obj)) {
        const proto = Object.getPrototypeOf(obj);
        if (proto === PLAIN_OBJECT || proto === null) {
            obj[key] = value;
            return;
        }
        if (obj instanceof PyDict || obj instanceof Map) {
            obj.set(key, value);
            return;
        }
        obj[key] = value;
        return;
    }
    if (Array.isArray(obj) || obj instanceof Uint8Array) {
        const i = normalize_index(obj.length, key);
        obj[i] = value;
        return;
    }
    if (obj instanceof PyDict || obj instanceof Map) {
        obj.set(key, value);
        return;
    }
    if (obj == null) {
        throw new PyError("TypeError", "'NoneType' object does not support item assignment");
    }
    obj[key] = value;
}

export function py_del(obj: any, key: any): void {
    if (Array.isArray(obj)) {
        const i = normalize_index(obj.length, key);
        if (i < 0 || i >= obj.length) {
            throw new PyError("IndexError", "list assignment index out of range");
        }
        obj.splice(i, 1);
        return;
    }
    if (obj instanceof PyDict || obj instanceof Map) {
        if (!obj.has(key)) {
            throw new PyError("KeyError", String(key));
        }
        obj.delete(key);
        return;
    }
    if (obj == null || !Object.prototype.hasOwnProperty.call(obj, key)) {
        throw new PyError("KeyError", String(key));
    }
    delete obj[key];
}

export function py_slice(seq: any, start: number | null, stop: number | null, step: number | null = null): any {
    const n = seq.length;
    const s = step == null ? 1 : step;
    if (s === 0) {
        throw new PyError("ValueError", "slice step cannot be zero");
    }
    let a = start == null ? (s > 0 ? 0 : n - 1) : start;
    let b = stop == null ? (s > 0 ? n : -n - 1) : stop;
    if (a < 0) {
        a += n;
    }
    if (b < 0) {
        b += n;
    }
    const out: any[] = [];
    if (s > 0) {
        if (a < 0) {
            a = 0;
        }
        if (b > n) {
            b = n;
        }
        for (let i = a; i < b; i += s) {
            out.push(seq[i]);
        }
    } else {
        if (a >= n) {
            a = n - 1;
        }
        for (let i = a; i > b; i += s) {
            if (i >= 0 && i < n) {
                out.push(seq[i]);
            }
        }
    }
    if (typeof seq === "string") {
        return out.join("");
    }
    return out;
}

export function py_mapping_get(obj: any, key: any, default_value: any = null): any {
    if (obj == null) {
        throw new PyError("AttributeError", "'NoneType' object has no attribute 'get'");
    }
    if (obj instanceof PyDict || obj instanceof Map) {
        return obj.has(key) ? obj.get(key) : default_value;
    }
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
        return obj[key];
    }
    return default_value;
}

export function py_mapping_pop(obj: any, key: any, default_value: any = null, has_default: boolean = false): any {
    if (obj instanceof PyDict || obj instanceof Map) {
        if (obj.has(key)) {
            const value = obj.get(key);
            obj.delete(key);
            return value;
        }
        if (has_default) {
            return default_value;
        }
        throw new PyError("KeyError", String(key));
    }
    if (obj != null && Object.prototype.hasOwnProperty.call(obj, key)) {
        const value = obj[key];
        delete obj[key];
        return value;
    }
    if (has_default) {
        return default_value;
    }
    throw new PyError("KeyError", String(key));
}

export function py_keys(obj: any): any[] {
    if (obj instanceof PyDict) {
        return obj.keys();
    }
    if (obj instanceof Map) {
        return Array.from(obj.keys());
    }
    return Object.keys(obj);
}

export function py_items(obj: any): any[] {
    if (obj instanceof PyDict) {
        return obj.items();
    }
    if (obj instanceof Map) {
        return Array.from(obj.entries());
    }
    const out = [];
    for (const key of Object.keys(obj)) {
        out.push([key, obj[key]]);
    }
    return out;
}

export function py_values(obj: any): any[] {
    if (obj instanceof PyDict) {
        return obj.values();
    }
    if (obj instanceof Map) {
        return Array.from(obj.values());
    }
    return Object.values(obj);
}

export function py_list_pop(arr: any[], index?: number): any {
    if (arr.length === 0) {
        throw new PyError("IndexError", "pop from empty list");
    }
    if (index === undefined) {
        return arr.pop();
    }
    const i = normalize_index(arr.length, index);
    if (i < 0 || i >= arr.length) {
        throw new PyError("IndexError", "pop index out of range");
    }
    return arr.splice(i, 1)[0];
}

export function py_list_remove(arr: any[], item: any): void {
    for (let i = 0; i < arr.length; i++) {
        if (py_eq(arr[i], item)) {
            arr.splice(i, 1);
            return;
        }
    }
    throw new PyError("ValueError", "list.remove(x): x not in list");
}

export function py_sorted(seq: any, keyFn: any = null, reverse: boolean = false): any[] {
    const arr = Array.isArray(seq) ? seq.slice() : py_iter(seq).slice();
    const decorated = arr.map((item, i) => ({
        item: item,
        k: keyFn ? keyFn(item) : item,
        i: i,
    }));
    decorated.sort((a, b) => {
        const c = py_cmp(a.k, b.k);
        if (c !== 0) {
            return reverse ? -c : c;
        }
        return a.i - b.i;
    });
    const out = [];
    for (const row of decorated) {
        out.push(row.item);
    }
    return out;
}

export function py_sort_inplace(arr: any[], keyFn: any = null, reverse: boolean = false): void {
    const sorted = py_sorted(arr, keyFn, reverse);
    arr.length = 0;
    for (const item of sorted) {
        arr.push(item);
    }
}

export function py_min_key(seq: any, keyFn: (item: any) => any): any {
    let best: any = null;
    let best_k: any = null;
    let found = false;
    for (const item of seq) {
        const k = keyFn(item);
        if (!found || py_cmp(k, best_k) < 0) {
            best = item;
            best_k = k;
            found = true;
        }
    }
    if (!found) {
        throw new PyError("ValueError", "min() arg is an empty sequence");
    }
    return best;
}

export function py_max_key(seq: any, keyFn: (item: any) => any): any {
    let best: any = null;
    let best_k: any = null;
    let found = false;
    for (const item of seq) {
        const k = keyFn(item);
        if (!found || py_cmp(k, best_k) > 0) {
            best = item;
            best_k = k;
            found = true;
        }
    }
    if (!found) {
        throw new PyError("ValueError", "max() arg is an empty sequence");
    }
    return best;
}

export function py_any(seq: any): boolean {
    for (const item of seq) {
        if (py_bool(item)) {
            return true;
        }
    }
    return false;
}

export function py_sum(seq: any, start: number = 0): number {
    let total = start;
    for (const item of py_iter(seq)) {
        total += item;
    }
    return total;
}

const object_ids = new WeakMap<any, number>();
let next_object_id = 1;

// Stable stand-in for Python id(). The number is not the CPython address.
// Code that uses id() only as a dict key matches within one runtime.
// Code that uses the numeric value (flank_sign_for_pair's parity bit) will
// not match CPython's id() bit for bit.
export function py_id(obj: any): number {
    if (obj == null || (typeof obj !== "object" && typeof obj !== "function")) {
        throw new PyError("TypeError", "py_id is only used on objects in this port");
    }
    let id = object_ids.get(obj);
    if (id === undefined) {
        id = next_object_id;
        next_object_id += 1;
        object_ids.set(obj, id);
    }
    return id;
}

export function py_hasattr(obj: any, name: string): boolean {
    try {
        if (obj == null) {
            return false;
        }
        return name in obj;
    } catch (err) {
        return false;
    }
}

export function py_getattr(obj: any, name: string, default_value: any = null, has_default: boolean = false): any {
    if (obj != null && (typeof obj === "object" || typeof obj === "function") && (name in obj)) {
        return obj[name];
    }
    if (!has_default) {
        throw new PyError("AttributeError", "has no attribute '" + name + "'");
    }
    return default_value;
}

export function py_is_list(value: any): boolean {
    return Array.isArray(value);
}

export function py_catch(err: any, kinds: string[]): boolean {
    if (kinds.indexOf("Exception") !== -1) {
        return err instanceof Error;
    }
    if (err instanceof PyError && kinds.indexOf(err.kind) !== -1) {
        return true;
    }
    if (err instanceof TypeError && (kinds.indexOf("TypeError") !== -1 || kinds.indexOf("AttributeError") !== -1)) {
        return true;
    }
    if (err instanceof ReferenceError && kinds.indexOf("NameError") !== -1) {
        return true;
    }
    return false;
}

function custom_to_string(value: any): string | null {
    if (value == null || typeof value !== "object") {
        return null;
    }
    if (typeof value.toString !== "function" || value.toString === Object.prototype.toString) {
        return null;
    }
    if (Array.isArray(value) || value instanceof PyDict || value instanceof Map) {
        return null;
    }
    return value.toString();
}

export function py_repr(value: any): string {
    if (value == null) {
        return "None";
    }
    if (value === true) {
        return "True";
    }
    if (value === false) {
        return "False";
    }
    if (typeof value === "number") {
        if (Number.isNaN(value)) {
            return "nan";
        }
        if (value === Infinity) {
            return "inf";
        }
        if (value === -Infinity) {
            return "-inf";
        }
        if (Object.is(value, -0)) {
            return "-0.0";
        }
        return String(value);
    }
    if (typeof value === "string") {
        return "'" + value.replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "'";
    }
    const custom = custom_to_string(value);
    if (custom !== null) {
        return custom;
    }
    if (Array.isArray(value)) {
        const parts = [];
        for (const item of value) {
            parts.push(py_repr(item));
        }
        return "[" + parts.join(", ") + "]";
    }
    if (value instanceof PyDict || value instanceof Map) {
        const parts = [];
        const entries = value instanceof PyDict ? value.items() : Array.from(value.entries());
        for (const pair of entries) {
            parts.push(py_repr(pair[0]) + ": " + py_repr(pair[1]));
        }
        return "{" + parts.join(", ") + "}";
    }
    if (value instanceof Error) {
        return value.message;
    }
    if (py_is_dict(value)) {
        const parts = [];
        for (const key of Object.keys(value)) {
            parts.push(py_repr(key) + ": " + py_repr(value[key]));
        }
        return "{" + parts.join(", ") + "}";
    }
    const name = value.constructor && value.constructor.name ? value.constructor.name : "object";
    return "<" + name + " object>";
}

export function py_str(value: any): string {
    if (typeof value === "string") {
        return value;
    }
    if (typeof value === "number") {
        if (Number.isNaN(value)) {
            return "nan";
        }
        if (value === Infinity) {
            return "inf";
        }
        if (value === -Infinity) {
            return "-inf";
        }
        if (Object.is(value, -0)) {
            return "-0.0";
        }
        // JS has one number type. Whole numbers print like Python ints ("1"),
        // not like Python floats ("1.0"). Format specs (.2f) use py_fixed.
        return String(value);
    }
    if (Array.isArray(value)) {
        const parts = [];
        for (const item of value) {
            parts.push(py_repr(item));
        }
        return "[" + parts.join(", ") + "]";
    }
    return py_repr(value);
}

export function py_fixed(value: number, digits: number): string {
    if (Number.isNaN(value)) {
        return "nan";
    }
    if (value === Infinity) {
        return "inf";
    }
    if (value === -Infinity) {
        return "-inf";
    }
    const rounded = py_round(value, digits);
    const neg = rounded < 0;
    const abs = Math.abs(rounded);
    const text = abs.toFixed(digits);
    return (neg ? "-" : "") + text;
}

export function py_format(value: any, spec: string): string {
    if (spec && spec.length > 1 && spec[spec.length - 1] === "f") {
        const digits = parseInt(spec.slice(1, spec.length - 1), 10);
        return py_fixed(Number(value), digits);
    }
    return py_str(value);
}

export function py_print(...args: any[]): void {
    const parts = [];
    for (const arg of args) {
        parts.push(py_str(arg));
    }
    console.log(parts.join(" "));
}

export function py_float(value: any): number {
    if (typeof value === "number") {
        return value;
    }
    if (typeof value === "boolean") {
        return value ? 1 : 0;
    }
    const s = String(value).trim();
    // Python accepts inf/infinity in any case. Number("inf") is NaN, so the
    // inf forms are translated before the numeric parse.
    const match = /^[+-]?(?:(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?|inf(?:inity)?|nan)$/i.exec(s);
    if (match === null) {
        throw new PyError("ValueError", "could not convert string to float: " + py_repr(value));
    }
    const lower = s.toLowerCase();
    if (lower === "inf" || lower === "+inf" || lower === "infinity" || lower === "+infinity") {
        return Infinity;
    }
    if (lower === "-inf" || lower === "-infinity") {
        return -Infinity;
    }
    if (lower === "nan" || lower === "+nan" || lower === "-nan") {
        return NaN;
    }
    return Number(s);
}

// Fields whose current value is a Python float, including whole numbers
// such as 100.0. JS has one number type, so str() cannot tell 100 from
// 100.0 unless the assignment that promoted the field recorded it.
const FLOAT_FIELDS: WeakMap<object, Set<string>> = new WeakMap();

export function py_mark_float(owner: any, field: string): void {
    if (owner === null || typeof owner !== "object") {
        return;
    }
    let set = FLOAT_FIELDS.get(owner);
    if (set === undefined) {
        set = new Set();
        FLOAT_FIELDS.set(owner, set);
    }
    set.add(field);
}

export function py_unmark_float(owner: any, field: string): void {
    if (owner === null || typeof owner !== "object") {
        return;
    }
    const set = FLOAT_FIELDS.get(owner);
    if (set !== undefined) {
        set.delete(field);
    }
}

export function py_is_float_field(owner: any, field: string): boolean {
    if (owner === null || typeof owner !== "object") {
        return false;
    }
    const set = FLOAT_FIELDS.get(owner);
    return set !== undefined && set.has(field);
}

export function py_float_str(value: any): string {
    // str() of a Python float. Whole values keep the trailing .0.
    const text = py_str(value);
    if (
        typeof value === "number"
        && Number.isFinite(value)
        && text.indexOf(".") === -1
        && text.indexOf("e") === -1
        && text.indexOf("E") === -1
    ) {
        return text + ".0";
    }
    return text;
}

// str() of a number that may be a Python int or a Python float.
// A non-integral value can only be a float. A whole value is an int
// unless as_float says a float operation produced it.
export function py_str_num(value: any, as_float: boolean = false): string {
    const n = typeof value === "number" ? value : Number(value);
    if (as_float || !Number.isInteger(n)) {
        return py_float_str(n);
    }
    return py_str(n);
}

// str(round(value, ndigits)). Python round keeps the input's type, so
// round(100, 1) is the int 100 and round(100.0, 1) is the float 100.0.
export function py_str_round(value: any, ndigits: number, as_float: boolean = false): string {
    const n = typeof value === "number" ? value : Number(value);
    const rounded = py_round(n, ndigits);
    if (as_float || !Number.isInteger(n)) {
        return py_float_str(rounded);
    }
    return py_str(rounded);
}
