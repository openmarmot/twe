/**
 * Python copy.copy and copy.deepcopy for the values this codebase uses:
 * lists, dicts (plain objects), and class instances.
 *
 * copy is shallow, same as Python. deepcopy walks nested lists and objects
 * and keeps a seen-map so cycles (an owner pointing at itself) do not loop.
 * Functions are returned as-is, matching copy.deepcopy of a function.
 *
 * Not covered: Python's memo of tuples, custom __deepcopy__, or copy of
 * file/socket objects. None of the ported modules need those.
 */

export function copy<T>(obj: T): T {
    if (obj === null || obj === undefined) {
        return obj;
    }
    if (typeof obj !== "object") {
        return obj;
    }
    if (Array.isArray(obj)) {
        return obj.slice() as T;
    }
    if (obj instanceof Date) {
        return new Date(obj.getTime()) as T;
    }
    const proto = Object.getPrototypeOf(obj);
    const out = Object.create(proto);
    for (const key of Object.keys(obj as object)) {
        (out as any)[key] = (obj as any)[key];
    }
    return out as T;
}

export function deepcopy<T>(obj: T, seen?: WeakMap<object, any>): T {
    if (obj === null || obj === undefined) {
        return obj;
    }
    if (typeof obj === "function") {
        return obj;
    }
    if (typeof obj !== "object") {
        return obj;
    }
    if (!seen) {
        seen = new WeakMap();
    }
    if (seen.has(obj as object)) {
        return seen.get(obj as object);
    }
    if (Array.isArray(obj)) {
        const out: any[] = [];
        seen.set(obj, out);
        for (const item of obj) {
            out.push(deepcopy(item, seen));
        }
        return out as T;
    }
    if (obj instanceof Date) {
        const d = new Date(obj.getTime());
        seen.set(obj, d);
        return d as T;
    }
    const proto = Object.getPrototypeOf(obj);
    const out = Object.create(proto);
    seen.set(obj as object, out);
    for (const key of Object.keys(obj as object)) {
        out[key] = deepcopy((obj as any)[key], seen);
    }
    return out as T;
}
