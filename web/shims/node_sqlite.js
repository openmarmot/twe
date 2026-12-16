// Browser stand-in for the node:sqlite import in code/ts_compat/io.ts.
// Save SQL runs on Node. The browser stores the database bytes; this class
// is only constructed if something calls sqlite_connect in the page.

export class DatabaseSync {
    constructor() {
        throw new Error("node:sqlite is not available in the browser");
    }
}

export default { DatabaseSync };
