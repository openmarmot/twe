// Browser stand-in for the node:sqlite import in code/ts_compat/io.ts.
// Campaign saves do not construct this. io.ts runs their SQL in memory and
// stores the tables in localStorage. This throws if a page reaches for
// node:sqlite directly.

export class DatabaseSync {
    constructor() {
        throw new Error("node:sqlite is not available in the browser");
    }
}

export default { DatabaseSync };
