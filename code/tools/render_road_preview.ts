/**
 * repo : https://github.com/openmarmot/twe
 *
 * notes : offline preview of a generated street-village town.
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

import * as map_generator from "../engine/map_generator.js";
import * as random from "../ts_compat/random.js";

type Img = { w: number; h: number; rgba: Buffer };

function crc32(buf: Buffer): number {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
        c ^= buf[i];
        for (let k = 0; k < 8; k++) {
            c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
        }
    }
    return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    out.write(type, 4, 4, "ascii");
    data.copy(out, 8);
    out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
    return out;
}

function encode_png(img: Img): Buffer {
    const raw = Buffer.alloc((img.w * 4 + 1) * img.h);
    for (let y = 0; y < img.h; y++) {
        raw[y * (img.w * 4 + 1)] = 0;
        img.rgba.copy(raw, y * (img.w * 4 + 1) + 1, y * img.w * 4, (y + 1) * img.w * 4);
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(img.w, 0);
    ihdr.writeUInt32BE(img.h, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    return Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk("IHDR", ihdr),
        chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
        chunk("IEND", Buffer.alloc(0)),
    ]);
}

function decode_png(file_path: string): Img {
    const buf = fs.readFileSync(file_path);
    let off = 8;
    let w = 0;
    let h = 0;
    let color = 6;
    const idats: Buffer[] = [];
    let palette: Buffer | null = null;
    let trns: Buffer | null = null;
    while (off < buf.length) {
        const len = buf.readUInt32BE(off);
        off += 4;
        const type = buf.toString("ascii", off, off + 4);
        off += 4;
        const data = buf.subarray(off, off + len);
        off += len + 4;
        if (type === "IHDR") {
            w = data.readUInt32BE(0);
            h = data.readUInt32BE(4);
            color = data[9];
        } else if (type === "PLTE") {
            palette = Buffer.from(data);
        } else if (type === "tRNS") {
            trns = Buffer.from(data);
        } else if (type === "IDAT") {
            idats.push(Buffer.from(data));
        } else if (type === "IEND") {
            break;
        }
    }
    const raw = zlib.inflateSync(Buffer.concat(idats));
    const bpp = color === 6 ? 4 : color === 2 ? 3 : 1;
    const stride = w * bpp;
    const pixels = Buffer.alloc(h * stride);
    let src = 0;
    for (let y = 0; y < h; y++) {
        const filter = raw[src++];
        const row = raw.subarray(src, src + stride);
        src += stride;
        const dest = y * stride;
        for (let x = 0; x < stride; x++) {
            const a = x >= bpp ? pixels[dest + x - bpp] : 0;
            const b = y > 0 ? pixels[dest - stride + x] : 0;
            const c = (x >= bpp && y > 0) ? pixels[dest - stride + x - bpp] : 0;
            let v = row[x];
            if (filter === 1) {
                v = (v + a) & 255;
            } else if (filter === 2) {
                v = (v + b) & 255;
            } else if (filter === 3) {
                v = (v + Math.floor((a + b) / 2)) & 255;
            } else if (filter === 4) {
                const p = a + b - c;
                const pa = Math.abs(p - a);
                const pb = Math.abs(p - b);
                const pc = Math.abs(p - c);
                const pr = (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
                v = (v + pr) & 255;
            }
            pixels[dest + x] = v;
        }
    }
    const rgba = Buffer.alloc(w * h * 4);
    for (let i = 0; i < w * h; i++) {
        if (color === 6) {
            rgba[i * 4] = pixels[i * 4];
            rgba[i * 4 + 1] = pixels[i * 4 + 1];
            rgba[i * 4 + 2] = pixels[i * 4 + 2];
            rgba[i * 4 + 3] = pixels[i * 4 + 3];
        } else if (color === 2) {
            rgba[i * 4] = pixels[i * 3];
            rgba[i * 4 + 1] = pixels[i * 3 + 1];
            rgba[i * 4 + 2] = pixels[i * 3 + 2];
            rgba[i * 4 + 3] = 255;
        } else if (color === 3 && palette !== null) {
            const idx = pixels[i];
            rgba[i * 4] = palette[idx * 3];
            rgba[i * 4 + 1] = palette[idx * 3 + 1];
            rgba[i * 4 + 2] = palette[idx * 3 + 2];
            rgba[i * 4 + 3] = trns !== null && idx < trns.length ? trns[idx] : 255;
        }
    }
    return { w: w, h: h, rgba: rgba };
}

function find_image_dir(): string {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const candidates = [
        path.resolve(here, "..", "images"),
        path.resolve(here, "..", "..", "..", "code", "images"),
    ];
    for (let i = 0; i < candidates.length; i++) {
        if (fs.existsSync(candidates[i])) {
            return candidates[i];
        }
    }
    return candidates[1];
}

function blit_rotated(
    dest: Img, src: Img, cx: number, cy: number, rotation: number, scale: number
): void {
    const rad = rotation * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const hw = src.w / 2;
    const hh = src.h / 2;
    const corners = [
        [-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh],
    ];
    let min_x = Infinity;
    let max_x = -Infinity;
    let min_y = Infinity;
    let max_y = -Infinity;
    for (let i = 0; i < corners.length; i++) {
        const x = corners[i][0];
        const y = corners[i][1];
        // pygame CCW rotation
        const rx = x * cos + y * sin;
        const ry = -x * sin + y * cos;
        const dx = cx + rx * scale;
        const dy = cy + ry * scale;
        if (dx < min_x) min_x = dx;
        if (dx > max_x) max_x = dx;
        if (dy < min_y) min_y = dy;
        if (dy > max_y) max_y = dy;
    }
    const x0 = Math.max(0, Math.floor(min_x) - 1);
    const x1 = Math.min(dest.w - 1, Math.ceil(max_x) + 1);
    const y0 = Math.max(0, Math.floor(min_y) - 1);
    const y1 = Math.min(dest.h - 1, Math.ceil(max_y) + 1);
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            const dx = (x - cx) / scale;
            const dy = (y - cy) / scale;
            // inverse of CCW rotation
            const sx = dx * cos - dy * sin + hw;
            const sy = dx * sin + dy * cos + hh;
            const ix = Math.floor(sx);
            const iy = Math.floor(sy);
            if (ix < 0 || iy < 0 || ix >= src.w || iy >= src.h) {
                continue;
            }
            const si = (iy * src.w + ix) * 4;
            const a = src.rgba[si + 3] / 255;
            if (a <= 0.01) {
                continue;
            }
            const di = (y * dest.w + x) * 4;
            dest.rgba[di] = Math.round(src.rgba[si] * a + dest.rgba[di] * (1 - a));
            dest.rgba[di + 1] = Math.round(src.rgba[si + 1] * a + dest.rgba[di + 1] * (1 - a));
            dest.rgba[di + 2] = Math.round(src.rgba[si + 2] * a + dest.rgba[di + 2] * (1 - a));
            dest.rgba[di + 3] = 255;
        }
    }
}

function main(): void {
    random.seed(7);
    const map_objects = map_generator.generate_map(["town"]);
    let town = null;
    for (let i = 0; i < map_objects.length; i++) {
        if (map_objects[i].world_builder_identity === "world_area_town") {
            town = map_objects[i];
            break;
        }
    }
    if (town === null) {
        throw new Error("no town generated");
    }

    const image_dir = find_image_dir();
    const cache: Record<string, Img> = {};
    function sprite(name: string): Img | null {
        if (cache[name] !== undefined) {
            return cache[name];
        }
        const p = path.join(image_dir, name + ".png");
        if (!fs.existsSync(p)) {
            return null;
        }
        cache[name] = decode_png(p);
        return cache[name];
    }

    const scale = 0.28;
    const view = 5200;
    const w = Math.round(view * scale);
    const h = Math.round(view * scale);
    const dest: Img = { w: w, h: h, rgba: Buffer.alloc(w * h * 4) };
    for (let i = 0; i < w * h; i++) {
        dest.rgba[i * 4] = 128;
        dest.rgba[i * 4 + 1] = 102;
        dest.rgba[i * 4 + 2] = 77;
        dest.rgba[i * 4 + 3] = 255;
    }

    const origin_x = town.world_coords[0];
    const origin_y = town.world_coords[1];
    function to_screen(coords: number[]): number[] {
        return [
            (coords[0] - origin_x) * scale + w / 2,
            (coords[1] - origin_y) * scale + h / 2,
        ];
    }

    const order = [
        "terrain_green",
        "main_road", "main_road_t", "main_road_cross", "main_road_end",
        "dirt_road", "dirt_road_t", "dirt_road_cross", "dirt_road_end", "dirt_road_join",
        "country_track", "country_track_t", "country_track_cross", "country_track_end",
        "country_track_join",
        "warehouse", "wooden_cottage", "village_house", "barn",
        "townhouse_l", "village_church", "ruined_house",
        "factory_hall", "machine_shop", "freight_depot",
        "grain_mill", "ruined_factory",
    ];
    const image_for: Record<string, string> = {
        "warehouse": "warehouse-outside",
        "wooden_cottage": "wooden_cottage_outside",
        "village_house": "village_house_outside",
        "barn": "barn_outside",
        "townhouse_l": "townhouse_l_outside",
        "village_church": "village_church_outside",
        "ruined_house": "ruined_house_outside",
        "factory_hall": "factory_hall_outside",
        "machine_shop": "machine_shop_outside",
        "freight_depot": "freight_depot_outside",
        "grain_mill": "grain_mill_outside",
        "ruined_factory": "ruined_factory_outside",
    };

    for (let pass = 0; pass < order.length; pass++) {
        const want = order[pass];
        for (let i = 0; i < map_objects.length; i++) {
            const obj = map_objects[i];
            if (obj.world_builder_identity !== want) {
                continue;
            }
            const dx = obj.world_coords[0] - origin_x;
            const dy = obj.world_coords[1] - origin_y;
            if (Math.abs(dx) > view / 2 + 400 || Math.abs(dy) > view / 2 + 400) {
                continue;
            }
            const name = image_for[want] !== undefined ? image_for[want] : want;
            const img = sprite(name);
            if (img === null) {
                continue;
            }
            const scr = to_screen(obj.world_coords);
            blit_rotated(dest, img, scr[0], scr[1], obj.rotation, scale);
        }
    }

    const out_dir = "/opt/cursor/artifacts";
    fs.mkdirSync(out_dir, { recursive: true });
    const out_path = path.join(out_dir, "road_redesign_preview.png");
    fs.writeFileSync(out_path, encode_png(dest));
    console.log("wrote " + out_path);
}

function fill_ground(dest: Img): void {
    for (let i = 0; i < dest.w * dest.h; i++) {
        dest.rgba[i * 4] = 128;
        dest.rgba[i * 4 + 1] = 102;
        dest.rgba[i * 4 + 2] = 77;
        dest.rgba[i * 4 + 3] = 255;
    }
}

function blit_panel(
    dest: Img, map_objects: any[], panel_x: number, panel_w: number, panel_h: number,
    sprite: (name: string) => Img | null
): void {
    let min_x = Infinity;
    let max_x = -Infinity;
    let min_y = Infinity;
    let max_y = -Infinity;
    for (let i = 0; i < map_objects.length; i++) {
        const id = map_objects[i].world_builder_identity;
        if (id !== "world_area_town" && id !== "warehouse"
            && id !== "wooden_cottage" && id !== "village_house"
            && id !== "barn" && id !== "townhouse_l"
            && id !== "village_church" && id !== "ruined_house"
            && id !== "factory_hall" && id !== "machine_shop"
            && id !== "freight_depot" && id !== "grain_mill"
            && id !== "ruined_factory"
            && id !== "main_road"
            && id !== "dirt_road" && id !== "country_track") {
            continue;
        }
        const x = map_objects[i].world_coords[0];
        const y = map_objects[i].world_coords[1];
        if (x < min_x) min_x = x;
        if (x > max_x) max_x = x;
        if (y < min_y) min_y = y;
        if (y > max_y) max_y = y;
    }
    const pad = 2800;
    min_x -= pad;
    max_x += pad;
    min_y -= pad;
    max_y += pad;
    const span_x = Math.max(1, max_x - min_x);
    const span_y = Math.max(1, max_y - min_y);
    const scale = Math.min((panel_w - 16) / span_x, (panel_h - 16) / span_y);
    const origin_x = (min_x + max_x) / 2;
    const origin_y = (min_y + max_y) / 2;
    const cx = panel_x + panel_w / 2;
    const cy = panel_h / 2;

    const order = [
        "main_road", "main_road_t", "main_road_cross", "main_road_end",
        "dirt_road", "dirt_road_t", "dirt_road_cross", "dirt_road_end", "dirt_road_join",
        "country_track", "country_track_t", "country_track_cross", "country_track_end",
        "country_track_join",
        "warehouse", "wooden_cottage", "village_house", "barn",
        "townhouse_l", "village_church", "ruined_house",
        "factory_hall", "machine_shop", "freight_depot",
        "grain_mill", "ruined_factory",
    ];
    const image_for: Record<string, string> = {
        "warehouse": "warehouse-outside",
        "wooden_cottage": "wooden_cottage_outside",
        "village_house": "village_house_outside",
        "barn": "barn_outside",
        "townhouse_l": "townhouse_l_outside",
        "village_church": "village_church_outside",
        "ruined_house": "ruined_house_outside",
        "factory_hall": "factory_hall_outside",
        "machine_shop": "machine_shop_outside",
        "freight_depot": "freight_depot_outside",
        "grain_mill": "grain_mill_outside",
        "ruined_factory": "ruined_factory_outside",
    };
    for (let pass = 0; pass < order.length; pass++) {
        const want = order[pass];
        for (let i = 0; i < map_objects.length; i++) {
            const obj = map_objects[i];
            if (obj.world_builder_identity !== want) {
                continue;
            }
            const name = image_for[want] !== undefined ? image_for[want] : want;
            const img = sprite(name);
            if (img === null) {
                continue;
            }
            if (obj.world_coords[0] < min_x - 400 || obj.world_coords[0] > max_x + 400
                || obj.world_coords[1] < min_y - 400 || obj.world_coords[1] > max_y + 400) {
                continue;
            }
            const sx = cx + (obj.world_coords[0] - origin_x) * scale;
            const sy = cy + (obj.world_coords[1] - origin_y) * scale;
            if (sx < panel_x - 20 || sx > panel_x + panel_w + 20
                || sy < -20 || sy > panel_h + 20) {
                continue;
            }
            blit_rotated(dest, img, sx, sy, obj.rotation, scale);
        }
    }
}

function render_multi_town_overview(): void {
    const image_dir = find_image_dir();
    const cache: Record<string, Img> = {};
    function sprite(name: string): Img | null {
        if (cache[name] !== undefined) {
            return cache[name];
        }
        const p = path.join(image_dir, name + ".png");
        if (!fs.existsSync(p)) {
            return null;
        }
        cache[name] = decode_png(p);
        return cache[name];
    }

    const panel_w = 980;
    const panel_h = 980;
    const gap = 16;
    const dest: Img = {
        w: panel_w * 2 + gap,
        h: panel_h,
        rgba: Buffer.alloc((panel_w * 2 + gap) * panel_h * 4),
    };
    fill_ground(dest);
    for (let y = 0; y < panel_h; y++) {
        for (let x = panel_w; x < panel_w + gap; x++) {
            const i = (y * dest.w + x) * 4;
            dest.rgba[i] = 48;
            dest.rgba[i + 1] = 40;
            dest.rgba[i + 2] = 32;
            dest.rgba[i + 3] = 255;
        }
    }

    const seeds = [11, 29];
    for (let s = 0; s < seeds.length; s++) {
        random.seed(seeds[s]);
        const map_objects = map_generator.generate_map(["town", "town", "town"]);
        blit_panel(dest, map_objects, s * (panel_w + gap), panel_w, panel_h, sprite);
    }

    const out_dir = "/opt/cursor/artifacts";
    fs.mkdirSync(out_dir, { recursive: true });
    const out_path = path.join(out_dir, "multi_town_overview.png");
    fs.writeFileSync(out_path, encode_png(dest));
    console.log("wrote " + out_path);
}

function render_varied_maps_preview(): void {
    const image_dir = find_image_dir();
    const cache: Record<string, Img> = {};
    function sprite(name: string): Img | null {
        if (cache[name] !== undefined) {
            return cache[name];
        }
        const p = path.join(image_dir, name + ".png");
        if (!fs.existsSync(p)) {
            return null;
        }
        cache[name] = decode_png(p);
        return cache[name];
    }

    const panel_w = 920;
    const panel_h = 920;
    const gap = 16;
    const dest: Img = {
        w: panel_w * 2 + gap,
        h: panel_h * 2 + gap,
        rgba: Buffer.alloc((panel_w * 2 + gap) * (panel_h * 2 + gap) * 4),
    };
    fill_ground(dest);
    for (let y = 0; y < dest.h; y++) {
        for (let x = 0; x < dest.w; x++) {
            const in_v_gap = x >= panel_w && x < panel_w + gap;
            const in_h_gap = y >= panel_h && y < panel_h + gap;
            if (!in_v_gap && !in_h_gap) {
                continue;
            }
            const i = (y * dest.w + x) * 4;
            dest.rgba[i] = 48;
            dest.rgba[i + 1] = 40;
            dest.rgba[i + 2] = 32;
            dest.rgba[i + 3] = 255;
        }
    }

    const seeds = [11, 47, 7, 13];
    for (let s = 0; s < seeds.length; s++) {
        random.seed(seeds[s]);
        const map_objects = map_generator.generate_map(["town", "town", "town"]);
        const col = s % 2;
        const row = Math.floor(s / 2);
        const panel_x = col * (panel_w + gap);
        const panel_y = row * (panel_h + gap);
        blit_panel_at(
            dest, map_objects, panel_x, panel_y, panel_w, panel_h, sprite
        );
    }

    const out_dir = "/opt/cursor/artifacts";
    fs.mkdirSync(out_dir, { recursive: true });
    const out_path = path.join(out_dir, "varied_maps_preview.png");
    fs.writeFileSync(out_path, encode_png(dest));
    console.log("wrote " + out_path);
}

function blit_panel_at(
    dest: Img, map_objects: any[], panel_x: number, panel_y: number,
    panel_w: number, panel_h: number,
    sprite: (name: string) => Img | null
): void {
    let min_x = Infinity;
    let max_x = -Infinity;
    let min_y = Infinity;
    let max_y = -Infinity;
    let main_min_x = Infinity;
    let main_max_x = -Infinity;
    let main_min_y = Infinity;
    let main_max_y = -Infinity;
    let main_count = 0;
    for (let i = 0; i < map_objects.length; i++) {
        const id = map_objects[i].world_builder_identity;
        const x = map_objects[i].world_coords[0];
        const y = map_objects[i].world_coords[1];
        if (id === "main_road") {
            main_count += 1;
            if (x < main_min_x) main_min_x = x;
            if (x > main_max_x) main_max_x = x;
            if (y < main_min_y) main_min_y = y;
            if (y > main_max_y) main_max_y = y;
            continue;
        }
        if (id !== "world_area_town" && id !== "warehouse"
            && id !== "wooden_cottage" && id !== "village_house"
            && id !== "barn" && id !== "townhouse_l"
            && id !== "village_church" && id !== "ruined_house"
            && id !== "factory_hall" && id !== "machine_shop"
            && id !== "freight_depot" && id !== "grain_mill"
            && id !== "ruined_factory"
            && id !== "dirt_road"
            && id !== "country_track") {
            continue;
        }
        if (x < min_x) min_x = x;
        if (x > max_x) max_x = x;
        if (y < min_y) min_y = y;
        if (y > max_y) max_y = y;
    }
    if (main_count > 0) {
        const horizontal = (main_max_x - main_min_x) >= (main_max_y - main_min_y);
        if (horizontal) {
            const offset = (main_min_y + main_max_y) / 2;
            if (offset < min_y) min_y = offset;
            if (offset > max_y) max_y = offset;
        } else {
            const offset = (main_min_x + main_max_x) / 2;
            if (offset < min_x) min_x = offset;
            if (offset > max_x) max_x = offset;
        }
    }
    const pad = 1800;
    min_x -= pad;
    max_x += pad;
    min_y -= pad;
    max_y += pad;
    const span_x = Math.max(1, max_x - min_x);
    const span_y = Math.max(1, max_y - min_y);
    const scale = Math.min((panel_w - 16) / span_x, (panel_h - 16) / span_y);
    const origin_x = (min_x + max_x) / 2;
    const origin_y = (min_y + max_y) / 2;
    const cx = panel_x + panel_w / 2;
    const cy = panel_y + panel_h / 2;

    const order = [
        "main_road", "main_road_t", "main_road_cross", "main_road_end",
        "dirt_road", "dirt_road_t", "dirt_road_cross", "dirt_road_end", "dirt_road_join",
        "country_track", "country_track_t", "country_track_cross", "country_track_end",
        "country_track_join",
        "warehouse", "wooden_cottage", "village_house", "barn",
        "townhouse_l", "village_church", "ruined_house",
        "factory_hall", "machine_shop", "freight_depot",
        "grain_mill", "ruined_factory",
    ];
    const image_for: Record<string, string> = {
        "warehouse": "warehouse-outside",
        "wooden_cottage": "wooden_cottage_outside",
        "village_house": "village_house_outside",
        "barn": "barn_outside",
        "townhouse_l": "townhouse_l_outside",
        "village_church": "village_church_outside",
        "ruined_house": "ruined_house_outside",
        "factory_hall": "factory_hall_outside",
        "machine_shop": "machine_shop_outside",
        "freight_depot": "freight_depot_outside",
        "grain_mill": "grain_mill_outside",
        "ruined_factory": "ruined_factory_outside",
    };
    for (let pass = 0; pass < order.length; pass++) {
        const want = order[pass];
        for (let i = 0; i < map_objects.length; i++) {
            const obj = map_objects[i];
            if (obj.world_builder_identity !== want) {
                continue;
            }
            const name = image_for[want] !== undefined ? image_for[want] : want;
            const img = sprite(name);
            if (img === null) {
                continue;
            }
            if (obj.world_coords[0] < min_x - 400 || obj.world_coords[0] > max_x + 400
                || obj.world_coords[1] < min_y - 400 || obj.world_coords[1] > max_y + 400) {
                continue;
            }
            const sx = cx + (obj.world_coords[0] - origin_x) * scale;
            const sy = cy + (obj.world_coords[1] - origin_y) * scale;
            if (sx < panel_x - 20 || sx > panel_x + panel_w + 20
                || sy < panel_y - 20 || sy > panel_y + panel_h + 20) {
                continue;
            }
            blit_rotated(dest, img, sx, sy, obj.rotation, scale);
        }
    }
}

const entry = process.argv[1];
if (entry !== undefined && path.resolve(entry) === fileURLToPath(import.meta.url)) {
    main();
    render_multi_town_overview();
    render_varied_maps_preview();
}
