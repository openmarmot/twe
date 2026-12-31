/**
 * 1x game-scale preview sheet for the Eastern Front airfield object batch.
 *
 *   node code/tools/render_airfield_preview.mjs
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const SCREENSHOT_DIR = path.join(ROOT, "screenshots");
const ARTIFACT_DIR = "/opt/cursor/artifacts";
const GROUND = [128, 102, 77];

function paeth(a, b, c) {
    const p = a + b - c;
    const pa = Math.abs(p - a);
    const pb = Math.abs(p - b);
    const pc = Math.abs(p - c);
    if (pa <= pb && pa <= pc) {
        return a;
    }
    if (pb <= pc) {
        return b;
    }
    return c;
}

function decode_png(file_path) {
    const buf = fs.readFileSync(file_path);
    let o = 8;
    const chunks = [];
    while (o < buf.length) {
        const len = buf.readUInt32BE(o);
        const type = buf.toString("ascii", o + 4, o + 8);
        chunks.push({ type, data: buf.subarray(o + 8, o + 8 + len) });
        o += 12 + len;
    }
    const ihdr = chunks.find((c) => c.type === "IHDR").data;
    const w = ihdr.readUInt32BE(0);
    const h = ihdr.readUInt32BE(4);
    const color = ihdr[9];
    const idat = Buffer.concat(chunks.filter((c) => c.type === "IDAT").map((c) => c.data));
    const raw = zlib.inflateSync(idat);
    const plte = chunks.find((c) => c.type === "PLTE")?.data;
    const trns = chunks.find((c) => c.type === "tRNS")?.data;
    let bpp = 4;
    if (color === 2) {
        bpp = 3;
    } else if (color === 3 || color === 0) {
        bpp = 1;
    } else if (color === 4) {
        bpp = 2;
    }
    const stride = w * bpp;
    const rows = [];
    let p = 0;
    let prev = Buffer.alloc(stride);
    for (let y = 0; y < h; y++) {
        const filter = raw[p++];
        const row = Buffer.from(raw.subarray(p, p + stride));
        p += stride;
        for (let i = 0; i < stride; i++) {
            const a = i >= bpp ? row[i - bpp] : 0;
            const b = prev[i];
            const c = i >= bpp ? prev[i - bpp] : 0;
            if (filter === 1) {
                row[i] = (row[i] + a) & 255;
            } else if (filter === 2) {
                row[i] = (row[i] + b) & 255;
            } else if (filter === 3) {
                row[i] = (row[i] + ((a + b) >> 1)) & 255;
            } else if (filter === 4) {
                row[i] = (row[i] + paeth(a, b, c)) & 255;
            }
        }
        rows.push(row);
        prev = row;
    }
    const rgba = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const di = (y * w + x) * 4;
            if (color === 6) {
                rgba[di] = rows[y][x * 4];
                rgba[di + 1] = rows[y][x * 4 + 1];
                rgba[di + 2] = rows[y][x * 4 + 2];
                rgba[di + 3] = rows[y][x * 4 + 3];
            } else if (color === 2) {
                rgba[di] = rows[y][x * 3];
                rgba[di + 1] = rows[y][x * 3 + 1];
                rgba[di + 2] = rows[y][x * 3 + 2];
                rgba[di + 3] = 255;
            } else if (color === 3) {
                const idx = rows[y][x];
                rgba[di] = plte[idx * 3];
                rgba[di + 1] = plte[idx * 3 + 1];
                rgba[di + 2] = plte[idx * 3 + 2];
                rgba[di + 3] = trns && idx < trns.length ? trns[idx] : 255;
            } else {
                rgba[di] = rows[y][x];
                rgba[di + 1] = rows[y][x];
                rgba[di + 2] = rows[y][x];
                rgba[di + 3] = 255;
            }
        }
    }
    return { w, h, rgba };
}

function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
        c ^= buf[i];
        for (let k = 0; k < 8; k++) {
            c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
        }
    }
    return (c ^ 0xffffffff) >>> 0;
}

function png_chunk(type, data) {
    const type_buf = Buffer.from(type, "ascii");
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const crc_buf = Buffer.alloc(4);
    crc_buf.writeUInt32BE(crc32(Buffer.concat([type_buf, data])), 0);
    return Buffer.concat([len, type_buf, data, crc_buf]);
}

function write_preview(name, w, h, rgba) {
    const repo_path = path.join(SCREENSHOT_DIR, name);
    write_png(repo_path, w, h, rgba);
    console.log("wrote", path.relative(ROOT, repo_path), w + "x" + h);
    if (fs.existsSync(ARTIFACT_DIR)) {
        const artifact_path = path.join(ARTIFACT_DIR, name);
        write_png(artifact_path, w, h, rgba);
        console.log("wrote", artifact_path, w + "x" + h);
    }
}

function write_png(file_path, w, h, rgba) {
    const raw = Buffer.alloc((w * 4 + 1) * h);
    for (let y = 0; y < h; y++) {
        const row = y * (w * 4 + 1);
        raw[row] = 0;
        rgba.copy(raw, row + 1, y * w * 4, (y + 1) * w * 4);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0);
    ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    const png = Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        png_chunk("IHDR", ihdr),
        png_chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
        png_chunk("IEND", Buffer.alloc(0)),
    ]);
    fs.mkdirSync(path.dirname(file_path), { recursive: true });
    fs.writeFileSync(file_path, png);
}

class Sheet {
    constructor(w, h) {
        this.w = w;
        this.h = h;
        this.rgba = Buffer.alloc(w * h * 4);
        for (let i = 0; i < w * h; i++) {
            this.rgba[i * 4] = GROUND[0];
            this.rgba[i * 4 + 1] = GROUND[1];
            this.rgba[i * 4 + 2] = GROUND[2];
            this.rgba[i * 4 + 3] = 255;
        }
    }

    blend(x, y, r, g, b, a) {
        x = x | 0;
        y = y | 0;
        if (x < 0 || y < 0 || x >= this.w || y >= this.h || a <= 0) {
            return;
        }
        const i = (y * this.w + x) * 4;
        const sa = a / 255;
        const da = this.rgba[i + 3] / 255;
        const out = sa + da * (1 - sa);
        this.rgba[i] = Math.round((r * sa + this.rgba[i] * da * (1 - sa)) / out);
        this.rgba[i + 1] = Math.round((g * sa + this.rgba[i + 1] * da * (1 - sa)) / out);
        this.rgba[i + 2] = Math.round((b * sa + this.rgba[i + 2] * da * (1 - sa)) / out);
        this.rgba[i + 3] = 255;
    }

    blit(img, dx, dy, rotation = 0) {
        const rad = rotation * Math.PI / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const cx = img.w / 2;
        const cy = img.h / 2;
        const corners = [[-cx, -cy], [cx, -cy], [-cx, cy], [cx, cy]];
        let minx = Infinity;
        let miny = Infinity;
        let maxx = -Infinity;
        let maxy = -Infinity;
        for (const [x, y] of corners) {
            const rx = x * cos - y * sin;
            const ry = x * sin + y * cos;
            minx = Math.min(minx, rx);
            maxx = Math.max(maxx, rx);
            miny = Math.min(miny, ry);
            maxy = Math.max(maxy, ry);
        }
        const out_w = Math.ceil(maxx - minx);
        const out_h = Math.ceil(maxy - miny);
        for (let y = 0; y < out_h; y++) {
            for (let x = 0; x < out_w; x++) {
                const rx = minx + x + 0.5;
                const ry = miny + y + 0.5;
                const sx = rx * cos + ry * sin + cx;
                const sy = -rx * sin + ry * cos + cy;
                const ix = Math.floor(sx);
                const iy = Math.floor(sy);
                if (ix < 0 || iy < 0 || ix >= img.w || iy >= img.h) {
                    continue;
                }
                const si = (iy * img.w + ix) * 4;
                this.blend(dx + x, dy + y, img.rgba[si], img.rgba[si + 1], img.rgba[si + 2], img.rgba[si + 3]);
            }
        }
        return [out_w, out_h];
    }

    blit_fit(img, dx, dy, max_w, max_h) {
        const scale = Math.min(1, max_w / img.w, max_h / img.h);
        const dw = Math.max(1, Math.round(img.w * scale));
        const dh = Math.max(1, Math.round(img.h * scale));
        for (let y = 0; y < dh; y++) {
            for (let x = 0; x < dw; x++) {
                const sx = Math.min(img.w - 1, Math.floor(x / scale));
                const sy = Math.min(img.h - 1, Math.floor(y / scale));
                const si = (sy * img.w + sx) * 4;
                this.blend(dx + x, dy + y, img.rgba[si], img.rgba[si + 1], img.rgba[si + 2], img.rgba[si + 3]);
            }
        }
        return [dw, dh];
    }

    blit_scaled(img, dx, dy, scale) {
        for (let y = 0; y < img.h; y++) {
            for (let x = 0; x < img.w; x++) {
                const si = (y * img.w + x) * 4;
                for (let sy = 0; sy < scale; sy++) {
                    for (let sx = 0; sx < scale; sx++) {
                        this.blend(
                            dx + x * scale + sx,
                            dy + y * scale + sy,
                            img.rgba[si],
                            img.rgba[si + 1],
                            img.rgba[si + 2],
                            img.rgba[si + 3],
                        );
                    }
                }
            }
        }
    }
}

const FONT = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    "J": ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    "x": ["00000", "10001", "01010", "00100", "01010", "10001", "00000"],
    "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
    ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
    ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
    "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
    ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
};

function draw_text(sheet, text, x, y, scale = 2, color = [236, 228, 210]) {
    let cx = x;
    const up = text.toUpperCase();
    for (let i = 0; i < up.length; i++) {
        const glyph = FONT[up[i]] || FONT[text[i]] || FONT[" "];
        for (let gy = 0; gy < 7; gy++) {
            for (let gx = 0; gx < 5; gx++) {
                if (glyph[gy][gx] === "1") {
                    for (let sy = 0; sy < scale; sy++) {
                        for (let sx = 0; sx < scale; sx++) {
                            sheet.blend(cx + gx * scale + sx, y + gy * scale + sy, color[0], color[1], color[2], 255);
                        }
                    }
                }
            }
        }
        cx += 6 * scale;
    }
}

function load(rel) {
    return decode_png(path.join(ROOT, rel));
}

function tile_fill(sheet, img, x0, y0, cols, rows) {
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            sheet.blit(img, x0 + col * img.w, y0 + row * img.h);
        }
    }
}

function hash_pick(col, row, seed) {
    let n = Math.imul(col + 3, 374761393) + Math.imul(row + 7, 668265263) + Math.imul(seed, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return (n ^ (n >>> 16)) >>> 0;
}

function rotate_square(img, turns) {
    const t = ((turns % 4) + 4) % 4;
    if (t === 0) {
        return img;
    }
    const out = { w: img.w, h: img.h, rgba: Buffer.alloc(img.w * img.h * 4) };
    for (let y = 0; y < img.h; y++) {
        for (let x = 0; x < img.w; x++) {
            let sx = x;
            let sy = y;
            if (t === 1) {
                sx = y;
                sy = img.h - 1 - x;
            } else if (t === 2) {
                sx = img.w - 1 - x;
                sy = img.h - 1 - y;
            } else {
                sx = img.w - 1 - y;
                sy = x;
            }
            const di = (y * img.w + x) * 4;
            const si = (sy * img.w + sx) * 4;
            img.rgba.copy(out.rgba, di, si, si + 4);
        }
    }
    return out;
}

function tile_fill_mixed(sheet, variants, x0, y0, cols, rows, seed, mix_tiles) {
    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            const pick = mix_tiles ? hash_pick(col, row, seed) : 0;
            const img = variants[pick % variants.length];
            const turns = mix_tiles ? (hash_pick(col, row, seed + 19) % 4) : 0;
            sheet.blit(rotate_square(img, turns), x0 + col * img.w, y0 + row * img.h);
        }
    }
}

function blit_patch_scaled(sheet, variants, x0, y0, cols, rows, seed, mix_tiles, scale) {
    const tile = variants[0].w;
    const patch = {
        w: cols * tile,
        h: rows * tile,
        rgba: Buffer.alloc(cols * tile * rows * tile * 4),
    };
    const tmp = new Sheet(patch.w, patch.h);
    tile_fill_mixed(tmp, variants, 0, 0, cols, rows, seed, mix_tiles);
    patch.rgba = tmp.rgba;
    const dw = Math.round(patch.w * scale);
    const dh = Math.round(patch.h * scale);
    for (let y = 0; y < dh; y++) {
        for (let x = 0; x < dw; x++) {
            const sx = Math.min(patch.w - 1, Math.floor(x / scale));
            const sy = Math.min(patch.h - 1, Math.floor(y / scale));
            const si = (sy * patch.w + sx) * 4;
            sheet.blend(x0 + x, y0 + y, patch.rgba[si], patch.rgba[si + 1], patch.rgba[si + 2], 255);
        }
    }
    return [dw, dh];
}

function main() {
    const buildings = [
        ["field_hangar_wooden", "WOODEN FIELD HANGAR"],
        ["tent_hangar", "TENT HANGAR"],
        ["hangar_camo", "CAMOUFLAGED HANGAR"],
        ["wooden_barracks_hut", "WOODEN BARRACKS HUT"],
        ["flight_control_hut", "FLIGHT CONTROL HUT"],
        ["control_building_brick", "BRICK CONTROL BUILDING"],
        ["turf_dugout", "TURF DUGOUT"],
        ["soviet_log_shelter", "SOVIET LOG SHELTER"],
    ];
    const large_props = [
        ["revetment_fighter", "FIGHTER REVETMENT"],
        ["revetment_twin", "TWIN REVETMENT"],
        ["flak_pit_heavy", "HEAVY FLAK PIT"],
        ["camo_net", "CAMO NET"],
    ];
    const sprites = {};
    for (const [name] of buildings) {
        sprites[name + "_outside"] = load("code/images/" + name + "_outside.png");
        sprites[name + "_inside"] = load("code/images/" + name + "_inside.png");
    }
    for (const [name] of large_props) {
        sprites[name] = load("code/images/" + name + ".png");
    }
    sprites.hangar_outside = load("code/images/hangar_outside.png");
    sprites.t34 = load("code/engine/object_defs/vehicles/soviet/soviet_t34_76/images/t34_chassis.png");
    sprites.tree = load("code/images/pinus_sylvestris.png");
    sprites.barrel = load("code/images/barrel.png");
    sprites.crate = load("code/images/crate.png");
    sprites.airfield_grass = load("code/images/airfield_grass.png");
    sprites.airfield_grass_b = load("code/images/airfield_grass_b.png");
    sprites.airfield_grass_c = load("code/images/airfield_grass_c.png");
    sprites.airfield_worn_track = load("code/images/airfield_worn_track.png");
    sprites.airfield_worn_track_b = load("code/images/airfield_worn_track_b.png");
    sprites.airfield_worn_track_c = load("code/images/airfield_worn_track_c.png");
    sprites.flight_control_hut_outside = sprites.flight_control_hut_outside;
    sprites.landing_t = load("code/images/landing_t.png");
    sprites.windsock = load("code/images/windsock.png");
    sprites.flak_pit_light = load("code/images/flak_pit_light.png");
    sprites.revetment_fighter = sprites.revetment_fighter;
    sprites.camo_net = sprites.camo_net;

    const sheet = new Sheet(1680, 1680);
    draw_text(sheet, "EASTERN FRONT AIRFIELD OBJECTS", 28, 20, 3);
    draw_text(sheet, "OUTSIDE / INSIDE    LARGE PROPS AT REDUCED SCALE", 28, 50, 2);

    let y = 82;
    for (let i = 0; i < buildings.length; i++) {
        const [name, label] = buildings[i];
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = 28 + col * 820;
        const yy = y + row * 280;
        draw_text(sheet, label, x, yy, 2);
        sheet.blit_fit(sprites[name + "_outside"], x, yy + 22, 380, 240);
        sheet.blit_fit(sprites[name + "_inside"], x + 400, yy + 22, 380, 240);
    }
    y += 4 * 280 + 8;

    draw_text(sheet, "EXISTING HANGAR", 28, y, 2);
    sheet.blit_fit(sprites.hangar_outside, 28, y + 22, 300, 180);
    draw_text(sheet, "T-34 CHASSIS", 360, y, 2);
    sheet.blit(sprites.t34, 360, y + 40);
    y += 230;

    let px = 28;
    let prop_row_h = 0;
    for (let i = 0; i < large_props.length; i++) {
        const [name, label] = large_props[i];
        const img = sprites[name];
        const fitted_w = Math.min(img.w, 250);
        if (px + fitted_w > 1640) {
            px = 28;
            y += prop_row_h + 36;
            prop_row_h = 0;
        }
        draw_text(sheet, label, px, y, 2);
        const fitted = sheet.blit_fit(img, px, y + 20, 250, 200);
        px += Math.max(fitted[0], 150) + 28;
        prop_row_h = Math.max(prop_row_h, fitted[1] + 20);
    }
    write_preview("airfield_objects_preview.png", sheet.w, sheet.h, sheet.rgba);

    const vignette = new Sheet(2000, 1280);
    draw_text(vignette, "LUFTWAFFE FORWARD FIELD CORNER", 28, 18, 3);
    const vx = 28;
    const vy = 52;
    const grass_variants = [sprites.airfield_grass, sprites.airfield_grass_b, sprites.airfield_grass_c];
    const track_variants = [sprites.airfield_worn_track, sprites.airfield_worn_track_b, sprites.airfield_worn_track_c];
    tile_fill_mixed(vignette, grass_variants, vx, vy, 8, 5, 41, true);
    for (let col = 0; col < 7; col++) {
        const track = track_variants[col % track_variants.length];
        vignette.blit(rotate_square(track, 1), vx + 40 + col * track.w, vy + 980);
    }
    vignette.blit(sprites.tree, vx + 24, vy + 24);
    vignette.blit(sprites.tree, vx + 120, vy + 16);
    vignette.blit(sprites.tree, vx + 210, vy + 36);
    vignette.blit(sprites["revetment_fighter"], vx + 36, vy + 150);
    vignette.blit(sprites.camo_net, vx + 110, vy + 210);
    vignette.blit(sprites["revetment_fighter"], vx + 720, vy + 150);
    vignette.blit(sprites.camo_net, vx + 794, vy + 210);
    vignette.blit(sprites.flight_control_hut_outside, vx + 1420, vy + 48);
    vignette.blit(sprites.landing_t, vx + 980, vy + 900);
    vignette.blit(sprites.windsock, vx + 1280, vy + 980);
    vignette.blit(sprites.flak_pit_light, vx + 460, vy + 720);
    vignette.blit(sprites.t34, vx + 280, vy + 1040, 20);
    vignette.blit(sprites.barrel, vx + 1480, vy + 1080);
    vignette.blit(sprites.crate, vx + 1540, vy + 1090);
    write_preview("airfield_vignette_preview.png", vignette.w, vignette.h, vignette.rgba);

    const zoom_items = [
        ["landing_t", "LANDING T"],
        ["windsock", "WINDSOCK"],
        ["barbed_wire_fence", "BARBED WIRE"],
        ["slit_trench", "SLIT TRENCH"],
        ["turf_dugout_outside", "TURF DUGOUT"],
    ];
    const zoom_items_b = [
        ["camo_net", "CAMO NET"],
        ["flak_pit_light", "LIGHT FLAK PIT"],
    ];
    sprites.turf_dugout_outside = load("code/images/turf_dugout_outside.png");
    sprites.barbed_wire_fence = load("code/images/barbed_wire_fence.png");
    sprites.slit_trench = load("code/images/slit_trench.png");
    sprites.airfield_gravel = load("code/images/airfield_gravel.png");
    sprites.airfield_gravel_b = load("code/images/airfield_gravel_b.png");
    sprites.airfield_gravel_c = load("code/images/airfield_gravel_c.png");
    function write_prop_sheet(filename, title, items) {
        const zoom = new Sheet(1600, 1900);
        draw_text(zoom, title, 28, 20, 3);
        let zy = 60;
        let zx = 28;
        let row_h = 0;
        for (let i = 0; i < items.length; i++) {
            const [name, label] = items[i];
            const img = sprites[name];
            const zoom_scale = 2;
            const zw = img.w * zoom_scale;
            const zh = img.h * zoom_scale;
            if (zx + zw > 1560) {
                zx = 28;
                zy += row_h + 36;
                row_h = 0;
            }
            draw_text(zoom, label, zx, zy, 2);
            zoom.blit_scaled(img, zx, zy + 20, zoom_scale);
            zx += zw + 28;
            row_h = Math.max(row_h, zh + 20);
        }
        const used_h = Math.min(zoom.h, zy + row_h + 28);
        write_preview(filename, zoom.w, used_h, zoom.rgba);
    }
    write_prop_sheet("airfield_props_preview_2x.png", "AIRFIELD SMALL PROPS  2X CROP", zoom_items);
    write_prop_sheet("airfield_props_preview_2x_b.png", "AIRFIELD LARGE PROPS  2X CROP", zoom_items_b);

    const gravel_variants = [sprites.airfield_gravel, sprites.airfield_gravel_b, sprites.airfield_gravel_c];
    const ground_rows = [
        ["airfield_ground_tiles_preview.png", "GRASS", grass_variants, 51, sprites.airfield_grass],
        ["airfield_ground_track_preview.png", "WORN TRACK", track_variants, 53, sprites.airfield_worn_track],
        ["airfield_ground_gravel_preview.png", "GRAVEL", gravel_variants, 55, sprites.airfield_gravel],
    ];
    for (const [filename, label, variants, seed, close] of ground_rows) {
        const ground = new Sheet(1680, 1520);
        draw_text(ground, "AIRFIELD " + label + "  8X8 PATCH", 28, 20, 3);
        draw_text(ground, "LEFT SINGLE TILE    RIGHT MIXED VARIANTS AND ROTATION", 28, 50, 2);
        draw_text(ground, label + " SINGLE", 28, 82, 2);
        draw_text(ground, label + " MIXED", 860, 82, 2);
        blit_patch_scaled(ground, variants, 28, 104, 8, 8, seed, false, 0.4);
        blit_patch_scaled(ground, variants, 860, 104, 8, 8, seed, true, 0.4);
        draw_text(ground, label + " 2X", 28, 940, 2);
        ground.blit_scaled(close, 28, 962, 2);
        write_preview(filename, ground.w, ground.h, ground.rgba);
    }
}

main();
