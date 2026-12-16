/**
 * Read-only SQL for the dev server. The tools issue SELECT and
 * `PRAGMA query_only = ON`. Anything else is rejected before sqlite sees it.
 * The connection is also opened read-only, so a missed pattern still cannot write.
 */

export function sql_allowed(sql) {
    if (typeof sql !== "string") {
        return false;
    }
    const text = sql.trim().replace(/;+\s*$/g, "");
    if (!text || text.indexOf(";") !== -1) {
        return false;
    }
    if (/^select\b/i.test(text)) {
        return true;
    }
    if (/^pragma\s+query_only\s*(=\s*(on|1))?\s*$/i.test(text)) {
        return true;
    }
    return false;
}
