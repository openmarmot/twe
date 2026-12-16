// Browser stand-in for the named imports in ts_compat/random.ts.
// randomFillSync is what the shared generator calls for seed(null).
// createHash is only used for str/bytes seeds.

function randomFillSync(buf) {
    const view = buf instanceof Uint8Array
        ? buf
        : new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    crypto.getRandomValues(view);
    return buf;
}

function createHash() {
    throw new Error("node:crypto createHash is not in the browser shim (string seeds)");
}

const crypto_mod = { randomFillSync, createHash };

export default crypto_mod;
export { randomFillSync, createHash };
