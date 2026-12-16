// Browser stand-in for the node:fs imports already in the port
// (engine/log.ts, engine/game_menu.ts). Enough for those modules to load.
// Save-file listing stays empty. Log writes are dropped.

function mkdirSync() {}

function writeFileSync() {}

function existsSync() {
    return false;
}

function readFileSync() {
    throw new Error("node:fs.readFileSync is not available in the browser");
}

function statSync() {
    return {
        isFile() {
            return false;
        },
        isDirectory() {
            return false;
        },
    };
}

function opendirSync() {
    return {
        closeSync() {},
        readSync() {
            return null;
        },
        *[Symbol.iterator]() {},
    };
}

const fs = {
    mkdirSync,
    writeFileSync,
    existsSync,
    readFileSync,
    statSync,
    opendirSync,
};

export default fs;
export { mkdirSync, writeFileSync, existsSync, readFileSync, statSync, opendirSync };
