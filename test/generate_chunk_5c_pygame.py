"""Pygame reference values for the canvas shim.

Rotate sizes, rotozoom sizes, scale, flip, Rect, Vector2.rotate, key
constants, and the clock's 10-frame fps window (pygame 2.6.1 time.c).
"""

import json
import os
import struct
import sys
import time
from pathlib import Path

os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
os.environ.setdefault("SDL_AUDIODRIVER", "dummy")

try:
    import pygame
except ImportError:
    sys.stderr.write(
        "generate_chunk_5c_pygame.py needs the pygame module.\n"
        "Install the project dependency with:\n"
        "  pip install -r code/requirements.txt\n"
        "That installs pygame-ce, which provides pygame.\n"
    )
    sys.exit(1)

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "test" / "fixtures" / "chunk_5c_pygame.json"


def f32(value):
    return struct.unpack("f", struct.pack("f", float(value)))[0]


def simulate_clock(construct, steps):
    """Same control flow as pygame 2.6.1 clock_tick_base, with float32 math."""
    last = construct
    fps_tick = 0
    fps_count = 0
    fps = 0.0
    out = []
    for step in steps:
        now = step["now"]
        rate = f32(step["framerate"])
        if rate:
            endtime = int(f32(f32(1.0) / rate) * f32(1000.0))
            raw = now - last
            delay = endtime - raw
            if delay > 0:
                now = now + delay
        timepassed = now - last
        fps_count += 1
        last = now
        if not fps_tick:
            fps_count = 0
            fps_tick = now
        elif fps_count >= 10:
            dt = f32(f32(now - fps_tick) / f32(1000.0))
            fps = f32(f32(fps_count) / dt)
            fps_count = 0
            fps_tick = now
        out.append({
            "now": step["now"],
            "framerate": step["framerate"],
            "ms": int(timepassed),
            "fps": fps,
        })
    return out


def live_clock_matches_source():
    """The transcription stays at fps 0 until the 11th tick, like a real Clock."""
    clock = pygame.time.Clock()
    saw = []
    for _ in range(12):
        time.sleep(0.004)
        clock.tick()
        saw.append(clock.get_fps())
    if any(item != 0 for item in saw[:10]):
        raise SystemExit("pygame clock reported fps before the 10-frame window: %s" % saw)
    if saw[10] == 0 and saw[11] == 0:
        raise SystemExit("pygame clock never left 0 fps: %s" % saw)


def main():
    pygame.init()
    live_clock_matches_source()

    sizes = [(10, 4), (32, 32), (17, 9), (64, 8), (1, 1), (3, 5), (100, 50), (7, 13)]
    angles = list(range(-180, 361, 15)) + [0.1, 1, 12.34, 37.5, 89.9, 90.1, 179.9, 180, 270, 360, -90, 45]
    rotate = []
    for w, h in sizes:
        surf = pygame.Surface((w, h), pygame.SRCALPHA)
        for angle in angles:
            turned = pygame.transform.rotate(surf, angle)
            src_rect = surf.get_rect()
            dst_rect = turned.get_rect()
            rotate.append({
                "w": w,
                "h": h,
                "angle": angle,
                "size": list(turned.get_size()),
                "offset": [
                    src_rect.centerx - dst_rect.centerx,
                    src_rect.centery - dst_rect.centery,
                ],
            })

    scales = [0.25, 0.5, 1, 1.234, 1.5, 2, 0.333]
    rz_angles = [0, 1, 15, 37.2, 45, 90, 180, -30, 270, 360, 12.5]
    rotozoom = []
    for w, h in [(10, 4), (32, 32), (17, 9), (64, 8), (3, 5), (1, 1), (7, 13)]:
        surf = pygame.Surface((w, h), pygame.SRCALPHA)
        for angle in rz_angles:
            for scale in scales:
                turned = pygame.transform.rotozoom(surf, angle, scale)
                rotozoom.append({
                    "w": w,
                    "h": h,
                    "angle": angle,
                    "scale": scale,
                    "size": list(turned.get_size()),
                })
        empty = pygame.transform.rotozoom(surf, 20, 0)
        rotozoom.append({
            "w": w,
            "h": h,
            "angle": 20,
            "scale": 0,
            "size": list(empty.get_size()),
        })

    scale_rows = []
    surf = pygame.Surface((10, 4), pygame.SRCALPHA)
    for size in [(20, 8), (1, 1), (15, 15), (7, 3), (0, 4), (10, 0)]:
        scaled = pygame.transform.scale(surf, size)
        scale_rows.append({"w": 10, "h": 4, "size": list(size), "out": list(scaled.get_size())})

    flip_rows = []
    for flip_x, flip_y in [(False, False), (True, False), (False, True), (True, True)]:
        flipped = pygame.transform.flip(surf, flip_x, flip_y)
        flip_rows.append({
            "w": 10,
            "h": 4,
            "x": flip_x,
            "y": flip_y,
            "size": list(flipped.get_size()),
        })

    rect_rows = []

    def grab(rect):
        return {
            "x": rect.x,
            "y": rect.y,
            "w": rect.w,
            "h": rect.h,
            "center": list(rect.center),
            "topleft": list(rect.topleft),
            "right": rect.right,
            "bottom": rect.bottom,
            "size": list(rect.size),
        }

    rect = pygame.Rect(0, 0, 11, 5)
    rect_rows.append({"label": "odd center", "before": grab(rect)})
    rect.center = (100, 50)
    rect_rows.append({"label": "center set", "after": grab(rect)})
    rect = pygame.Rect(1.9, -2.2, 10.8, 5.1)
    rect_rows.append({"label": "float ctor", "after": grab(rect)})
    rect = pygame.Rect(0, 0, 10, 5)
    rect.right = 20
    rect.bottom = 30
    rect.centerx = 7
    rect.size = (3, 8)
    rect_rows.append({"label": "edges", "after": grab(rect)})
    rect = pygame.Rect(0, 0, 1, 1)
    rect.center = (0, 0)
    rect_rows.append({"label": "1x1 origin", "after": grab(rect)})
    rect = pygame.Rect(0, 0, 2, 2)
    rect.center = (0, 0)
    rect_rows.append({"label": "2x2 origin", "after": grab(rect)})
    host = pygame.Surface((11, 5))
    rect_rows.append({"label": "get_rect", "after": grab(host.get_rect())})
    rect_rows.append({"label": "get_rect center", "after": grab(host.get_rect(center=(100, 50)))})
    rect_rows.append({"label": "get_rect topleft", "after": grab(host.get_rect(topleft=(3, 4)))})
    rect_rows.append({"label": "midbottom", "after": grab(pygame.Surface((10, 4)).get_rect(midbottom=(5, 9)))})

    vectors = []
    samples = [
        (3.5, -2.25, 0),
        (3.5, -2.25, 90),
        (3.5, -2.25, -90),
        (3.5, -2.25, 45),
        (3.5, -2.25, 180),
        (3.5, -2.25, 15),
        (3.5, -2.25, 37.5),
        (3.5, -2.25, -15),
        (3.5, -2.25, 1),
        (1, 0, 90),
        (1, 0, 180),
        (1, 0, 270),
        (1, 0, 0),
        (5, -3, 180),
        (0.1, 0.2, -33.3),
        (100, 1, 0.01),
        (-7, 8, 270),
        (4, 0, 12.5),
        (-2.5, 6.25, 33),
    ]
    for x, y, angle in samples:
        turned = pygame.math.Vector2(x, y).rotate(angle)
        vectors.append({
            "x": x,
            "y": y,
            "angle": angle,
            "rx": turned.x,
            "ry": turned.y,
        })

    key_names = [
        "K_a", "K_w", "K_s", "K_d", "K_f", "K_g", "K_t", "K_b", "K_p", "K_r",
        "K_z", "K_x", "K_i", "K_j", "K_k", "K_l", "K_m", "K_n", "K_o",
        "K_0", "K_1", "K_2", "K_3", "K_4", "K_5", "K_6", "K_7", "K_8", "K_9",
        "K_UP", "K_DOWN", "K_LEFT", "K_RIGHT", "K_ESCAPE", "K_TAB", "K_SPACE",
        "K_LCTRL", "K_RCTRL", "K_BACKQUOTE", "K_MINUS", "K_EQUALS",
        "K_LEFTBRACKET", "K_RIGHTBRACKET", "K_LSHIFT", "K_RETURN", "K_BACKSPACE",
    ]
    keys = [{"name": name, "value": int(getattr(pygame, name))} for name in key_names]
    codes = [
        ("KeyW", "w", "K_w"),
        ("KeyA", "A", "K_a"),
        ("KeyZ", "z", "K_z"),
        ("Digit0", "0", "K_0"),
        ("Digit9", "9", "K_9"),
        ("ArrowUp", "ArrowUp", "K_UP"),
        ("ArrowDown", "ArrowDown", "K_DOWN"),
        ("ArrowLeft", "ArrowLeft", "K_LEFT"),
        ("ArrowRight", "ArrowRight", "K_RIGHT"),
        ("Escape", "Escape", "K_ESCAPE"),
        ("Tab", "Tab", "K_TAB"),
        ("Space", " ", "K_SPACE"),
        ("ControlLeft", "Control", "K_LCTRL"),
        ("ControlRight", "Control", "K_RCTRL"),
        ("Backquote", "`", "K_BACKQUOTE"),
        ("Minus", "-", "K_MINUS"),
        ("Equal", "=", "K_EQUALS"),
        ("BracketLeft", "[", "K_LEFTBRACKET"),
        ("BracketRight", "]", "K_RIGHTBRACKET"),
        ("ShiftLeft", "Shift", "K_LSHIFT"),
        ("Enter", "Enter", "K_RETURN"),
        ("Backspace", "Backspace", "K_BACKSPACE"),
    ]
    browser_keys = []
    for code, key, name in codes:
        browser_keys.append({
            "code": code,
            "key": key,
            "name": name,
            "value": int(getattr(pygame, name)),
        })

    clock_steps = []
    cursor = 5000
    for i in range(16):
        cursor += 16 + (i % 3)
        clock_steps.append({"now": cursor, "framerate": 0})
    clock_steps.append({"now": cursor + 5, "framerate": 60})
    clock_steps.append({"now": cursor + 40, "framerate": 60})
    clock = simulate_clock(5000, clock_steps)

    payload = {
        "rotate": rotate,
        "rotozoom": rotozoom,
        "scale": scale_rows,
        "flip": flip_rows,
        "rect": rect_rows,
        "vector": vectors,
        "keys": keys,
        "browser_keys": browser_keys,
        "events": {
            "QUIT": int(pygame.QUIT),
            "KEYDOWN": int(pygame.KEYDOWN),
            "MOUSEBUTTONDOWN": int(pygame.MOUSEBUTTONDOWN),
            "MOUSEMOTION": int(pygame.MOUSEMOTION),
        },
        "flags": {
            "FULLSCREEN": int(pygame.FULLSCREEN),
            "DOUBLEBUF": int(pygame.DOUBLEBUF),
            "SCALED": int(pygame.SCALED),
            "RESIZABLE": int(pygame.RESIZABLE),
        },
        "clock": {"construct": 5000, "steps": clock},
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload), encoding="utf-8")
    print("wrote", OUT, "rotate", len(rotate), "rotozoom", len(rotozoom))


if __name__ == "__main__":
    main()
