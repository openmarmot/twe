// Browser stand-in so code/ts_compat/io.ts can load. The browser file
// backend does not call these.

export function tmpdir() {
    return "/tmp";
}

export default { tmpdir };
