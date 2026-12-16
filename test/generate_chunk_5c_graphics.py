"""Non-drawing graphics_2d_pygame behavior, with a fake pygame.

Camera translation, grid culling, image-cache keys, text queues, the
briefing layout, and parse_screen_size. Fonts in the layout cases use a
fixed width so the test is the wrapping math, not freesans metrics.
"""

import json
import os
import sys
import types
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

# Real Vector2 so blit offsets are pygame's. Everything else is a stub so
# importing the renderer does not open a window.
os.environ.setdefault("SDL_VIDEODRIVER", "dummy")
os.environ.setdefault("SDL_AUDIODRIVER", "dummy")
import pygame as real_pygame

fake = types.ModuleType("pygame")
fake.math = types.ModuleType("pygame.math")
fake.math.Vector2 = real_pygame.math.Vector2
fake.freetype = types.ModuleType("pygame.freetype")
fake.locals = types.ModuleType("pygame.locals")
fake.transform = types.ModuleType("pygame.transform")
fake.display = types.ModuleType("pygame.display")
fake.event = types.ModuleType("pygame.event")
fake.image = types.ModuleType("pygame.image")
fake.key = types.ModuleType("pygame.key")
fake.mouse = types.ModuleType("pygame.mouse")
fake.draw = types.ModuleType("pygame.draw")
fake.time = types.ModuleType("pygame.time")
fake.surface = types.ModuleType("pygame.surface")

rotozoom_calls = []


class FakeSurface(object):
    def __init__(self, size):
        self.w = size[0]
        self.h = size[1]
        self.path = None

    def get_size(self):
        return (self.w, self.h)

    def get_width(self):
        return self.w

    def get_height(self):
        return self.h

    def convert(self):
        return self

    def convert_alpha(self):
        return self

    def fill(self, color):
        return None

    def blit(self, source, dest):
        return None

    def set_clip(self, rect):
        return None


def rotozoom(surf, angle, scale):
    rotozoom_calls.append([angle, scale, list(surf.get_size())])
    return FakeSurface(surf.get_size())


fake.display.flip = lambda: None
fake.display.update = lambda: None
fake.transform.rotozoom = rotozoom
fake.transform.scale = lambda surf, size: FakeSurface(size)
fake.transform.rotate = real_pygame.transform.rotate
fake.Surface = FakeSurface
fake.surface.Surface = FakeSurface
fake.Rect = real_pygame.Rect

sys.modules["pygame"] = fake
sys.modules["pygame.math"] = fake.math
sys.modules["pygame.freetype"] = fake.freetype
sys.modules["pygame.locals"] = fake.locals
sys.modules["pygame.transform"] = fake.transform
sys.modules["pygame.display"] = fake.display
sys.modules["pygame.event"] = fake.event
sys.modules["pygame.image"] = fake.image
sys.modules["pygame.key"] = fake.key
sys.modules["pygame.mouse"] = fake.mouse
sys.modules["pygame.draw"] = fake.draw
sys.modules["pygame.time"] = fake.time
sys.modules["pygame.surface"] = fake.surface

from engine.graphics_2d_pygame import Graphics_2D_Pygame
import twe


class MetricFont(object):
    def __init__(self, size):
        self.size = size
        self.drawn = []

    def get_rect(self, text):
        width = len(text) * self.size
        height = self.size + 3
        return real_pygame.Rect(0, 0, width, height)

    def render_to(self, surf, dest, text, color):
        self.drawn.append({
            "text": text,
            "x": dest[0],
            "y": dest[1],
            "color": list(color) if isinstance(color, tuple) else color,
        })


def bare():
    engine = Graphics_2D_Pygame.__new__(Graphics_2D_Pygame)
    engine.screen_size = (800, 600)
    engine.screen_center = [400, 300]
    engine.view_buffer = 100
    engine.render_level_count = 10
    engine.renderlists = [[] for _ in range(10)]
    engine.render_count = 0
    engine.image_cache = {}
    engine.images = {}
    engine.small_font = MetricFont(14)
    engine.medium_font = MetricFont(18)
    engine.large_font = MetricFont(30)
    engine.menu_color = "#ffffff"
    engine.color_black = "#000000"
    engine.draw_collision = False
    engine.double_buffering = True
    engine.screen = FakeSurface((800, 600))
    engine.background = FakeSurface((800, 600))
    engine.mode = 1
    engine.vsync_enabled = True
    engine.max_fps = 60
    engine.debug_text_frame_counter = 0
    engine.debug_text_update_interval = 30
    engine.key_press_actions = {}
    engine.key_down_translations = {}
    engine.quit = False
    engine.saved_scale = None
    engine.last_aar_screenshot_time = 0
    engine.aar_screenshot_interval = 10
    return engine


def translation_cases():
    rows = []
    samples = [
        {"scale": 1, "coords": [0, 0], "center": [400, 300]},
        {"scale": 2, "coords": [1.5, -2.5], "center": [640, 360]},
        {"scale": 1.5, "coords": [10.25, 0.5], "center": [100, 80]},
        {"scale": 0.5, "coords": [-4, 8.5], "center": [320, 240]},
        {"scale": 3, "coords": [2.5, 2.5], "center": [800, 600]},
    ]
    for sample in samples:
        engine = bare()
        engine.screen_center = list(sample["center"])
        engine.world = types.SimpleNamespace(
            scale=sample["scale"],
            player=types.SimpleNamespace(
                world_coords=list(sample["coords"]),
                screen_coords=[0, 0],
            ),
        )
        translation = engine.get_translation()
        rows.append({
            "scale": sample["scale"],
            "coords": sample["coords"],
            "center": sample["center"],
            "translation": list(translation),
            "player_screen": list(engine.world.player.screen_coords),
        })
    return rows


def obj(name, **fields):
    base = {
        "name": name,
        "render": True,
        "scale_modifier": 0,
        "minimum_visible_scale": 0,
        "render_level": 2,
        "is_player": False,
        "is_turret": False,
        "world_coords": [0, 0],
        "screen_coords": [0, 0],
        "ai": None,
    }
    base.update(fields)
    return types.SimpleNamespace(**base)


class Square(object):
    def __init__(self, name, top_left, bottom_right, objects):
        self.name = name
        self.top_left = top_left
        self.bottom_right = bottom_right
        self.wo_objects = objects
        self.visible = False

    def switch_to_visible(self):
        self.visible = True


def cull_cases():
    engine = bare()
    engine.screen_size = (800, 600)
    engine.screen_center = [400, 300]
    player = types.SimpleNamespace(world_coords=[0, 0], screen_coords=[0, 0], is_player=True)
    vehicle = types.SimpleNamespace(world_coords=[10, 20])
    turret = obj(
        "turret",
        is_turret=True,
        world_coords=[14, 23],
        render_level=4,
        ai=types.SimpleNamespace(vehicle=vehicle),
    )
    hidden = obj("hidden", render=False, world_coords=[5, 5])
    tiny = obj("tiny", world_coords=[6, 6], minimum_visible_scale=5, scale_modifier=0)
    near = obj("near", world_coords=[10.5, -0.5], render_level=3)
    edge = obj("edge", world_coords=[490, 0], render_level=1)
    far = obj("far", world_coords=[10000, 10000], render_level=2)
    player_wo = obj("player", is_player=True, world_coords=[0, 0], render_level=5)
    player_wo.world_coords = player.world_coords
    squares = [
        Square("near", [-100, -100], [100, 100], [near, hidden, tiny, turret, player_wo]),
        Square("edge", [490, -10], [800, 10], [edge]),
        Square("far", [10000, 10000], [11000, 11000], [far]),
    ]
    index = {}
    for square in squares:
        index[square.name] = square
    engine.world = types.SimpleNamespace(
        scale=1,
        player=player,
        grid_manager=types.SimpleNamespace(index_map=index),
    )
    # second scale / half-pixel camera, same squares rebuilt below
    engine.update_render_info()
    rendered = []
    for level, bucket in enumerate(engine.renderlists):
        for item in bucket:
            rendered.append({
                "name": item.name,
                "level": level,
                "screen": list(item.screen_coords),
            })
    first = {
        "scale": 1,
        "player": [0, 0],
        "center": [400, 300],
        "screen": [800, 600],
        "render_count": engine.render_count,
        "visible": {square.name: square.visible for square in squares},
        "rendered": rendered,
        "player_screen": list(player.screen_coords),
    }

    engine = bare()
    engine.screen_size = (640, 480)
    engine.screen_center = [320, 240]
    player = types.SimpleNamespace(world_coords=[1.5, -2.5], screen_coords=[0, 0])
    body = obj("body", world_coords=[1.25, 0.25], render_level=3)
    other = obj("other", world_coords=[-80, 40], render_level=2, scale_modifier=0.25, minimum_visible_scale=2)
    squares = [
        Square("a", [-50, -50], [50, 50], [body, other]),
        Square("b", [5000, 5000], [5100, 5100], [obj("gone", world_coords=[5000, 5000])]),
    ]
    index = {square.name: square for square in squares}
    engine.world = types.SimpleNamespace(
        scale=2,
        player=player,
        grid_manager=types.SimpleNamespace(index_map=index),
    )
    engine.update_render_info()
    rendered = []
    for level, bucket in enumerate(engine.renderlists):
        for item in bucket:
            rendered.append({
                "name": item.name,
                "level": level,
                "screen": list(item.screen_coords),
            })
    second = {
        "scale": 2,
        "player": [1.5, -2.5],
        "center": [320, 240],
        "screen": [640, 480],
        "render_count": engine.render_count,
        "visible": {square.name: square.visible for square in squares},
        "rendered": rendered,
        "player_screen": list(player.screen_coords),
    }
    return [first, second]


def cache_cases():
    rows = []
    samples = [
        # Floats, matching world.scale and rotation_angle. round() then keeps
        # the trailing ".0" that an int argument would not.
        {"name": "kar98k", "index": 0, "world_scale": 1.0, "modifier": 0.0, "angle": 0.0, "size": [40, 16], "rot": None},
        {"name": "kar98k", "index": 0, "world_scale": 1.0, "modifier": 0.5, "angle": 12.5, "size": [17, 9], "rot": [4, -2]},
        {"name": "panzer", "index": 1, "world_scale": 1.5, "modifier": 0.0, "angle": 90.0, "size": [17, 9], "rot": [0, 0]},
        {"name": "panzer", "index": 0, "world_scale": 2.0, "modifier": -0.25, "angle": 2.5, "size": [8, 8], "rot": [1.5, 0.5]},
        {"name": "crate", "index": 0, "world_scale": 1.0, "modifier": 0.0005, "angle": 0.05, "size": [3, 5], "rot": None},
        {"name": "crate", "index": 0, "world_scale": 1.0, "modifier": 0.0, "angle": 45.25, "size": [10, 4], "rot": [8, 1]},
    ]
    for sample in samples:
        del rotozoom_calls[:]
        engine = bare()
        engine.world = types.SimpleNamespace(scale=sample["world_scale"])
        base = FakeSurface(sample["size"])
        names = ["kar98k", "panzer"]
        engine.images = {sample["name"]: base}
        wo = types.SimpleNamespace(
            reset_image=True,
            image_list=[sample["name"], "other"],
            image_index=sample["index"] if sample["name"] != "kar98k" or sample["index"] == 0 else 0,
            rotation_angle=sample["angle"],
            scale_modifier=sample["modifier"],
            image_center=None,
            image_rotation_offset=sample["rot"],
        )
        if sample["name"] == "panzer" and sample["index"] == 1:
            wo.image_list = ["other", "panzer"]
            engine.images = {"panzer": base, "other": base}
        engine.reset_pygame_image(wo)
        calls_after_first = len(rotozoom_calls)
        key = list(engine.image_cache[engine.world.scale].keys())[0]
        first_image = wo.image
        engine.reset_pygame_image(wo)
        rows.append({
            "image": sample["name"],
            "index": wo.image_index,
            "world_scale": sample["world_scale"],
            "modifier": sample["modifier"],
            "angle": sample["angle"],
            "size": sample["size"],
            "rotation_offset": sample["rot"],
            "key": key,
            "center": list(wo.image_center),
            "blit_offset": None if wo.image_blit_offset is None else [wo.image_blit_offset[0], wo.image_blit_offset[1]],
            "calls_after_first": calls_after_first,
            "calls_after_second": len(rotozoom_calls),
            "cache_hit": wo.image is first_image,
        })
    # missing center
    engine = bare()
    engine.world = types.SimpleNamespace(scale=1)
    engine.images = {"blank": FakeSurface((4, 4))}
    wo = types.SimpleNamespace(
        reset_image=True,
        image_list=["blank"],
        image_index=0,
        rotation_angle=0,
        scale_modifier=0,
        image_center=None,
        image_rotation_offset=[3, 3],
    )
    # force the center path: rotozoom sets center from size, so a null center
    # only happens when update_image_blit_offset is called with center None.
    wo.image_center = None
    engine.update_image_blit_offset(wo, 1)
    rows.append({
        "image": "blank",
        "null_center": True,
        "blit_offset": wo.image_blit_offset,
    })
    return rows


def text_cases():
    engine = bare()
    player = types.SimpleNamespace(world_coords=[0, 0], screen_coords=[0, 0])
    engine.world = types.SimpleNamespace(
        scale=1,
        player=player,
        grid_manager=types.SimpleNamespace(index_map={}),
        text_queue=["alpha", "bravo", "charlie", "delta"],
        text_queue_display_size=2,
        world_menu=types.SimpleNamespace(text_queue=["menu-1", "menu-2"]),
        debug_mode=True,
        debug_text_queue=["dbg"],
        display_vehicle_text=True,
        vehicle_text_queue=["veh"],
        display_weapon_range=False,
    )
    engine.small_font.drawn = []
    engine.render_mode_1()
    drawn = engine.small_font.drawn
    return {
        "lines": drawn,
        "render_count": engine.render_count,
    }


def debug_queue_case():
    engine = bare()
    engine.render_count = 4
    state = {"updates": []}

    def world_update(seconds, fps):
        state["updates"].append([seconds, fps])

    def update_debug_info():
        engine.world.debug_text_queue = ["World scale: 1"]

    engine.world = types.SimpleNamespace(
        update=world_update,
        debug_mode=True,
        is_paused=False,
        debug_text_queue=[],
        update_debug_info=update_debug_info,
        aar_mode_enabled=False,
        exit_world=False,
        vehicle_diagnostics=False,
    )
    engine.clock = types.SimpleNamespace(tick=lambda fr: 16, get_fps=lambda: 60.4)
    fake.event.get = lambda: []
    fake.key.get_pressed = lambda: {}

    snapshots = []
    for i in range(30):
        engine.update()
        if i in (0, 28, 29):
            snapshots.append({
                "frame": i + 1,
                "queue": list(engine.world.debug_text_queue),
                "counter": engine.debug_text_frame_counter,
            })
    return {
        "snapshots": snapshots,
        "first_update": state["updates"][0],
        "update_count": len(state["updates"]),
    }


def briefing_cases():
    engine = bare()
    engine.screen_size = (800, 600)
    banner = {
        "kicker": "QUICK BATTLE",
        "title": "A very long battle title that should be shortened for the column",
        "page": "2 / 4",
        "facts": ["German 1944", "Soviet", "Winter", "Points 5000", "Map north"],
    }
    footer = ["[Enter] start", "[Esc] back", "[Left] page", "[Right] page", "edit counts with numbers"]
    layout = engine.briefing_layout(banner, footer)
    # JSON-friendly copy
    dumped = {}
    for key, value in layout.items():
        dumped[key] = value
    narrow = bare()
    narrow.screen_size = (320, 240)
    narrow_layout = narrow.briefing_layout({"facts": ["one", "two", "three", "four"]}, ["hold"])
    fit = [
        engine.fit_menu_line("short", 200),
        engine.fit_menu_line("abcdefghijklmnopqrstuvwxyz", 14 * 8),
        engine.fit_menu_line(None, 100),
        engine.fit_menu_line("", 100),
        engine.fit_menu_line("abcdef", 10),
        engine.fit_menu_line("hello world", 14 * 6, engine.medium_font),
    ]
    return {
        "wide": dumped,
        "narrow": {key: narrow_layout[key] for key in narrow_layout},
        "fit": fit,
    }


def screen_cases():
    samples = [
        "1280x720",
        "1280X720",
        "320x240",
        "319x240",
        "320x239",
        "100x100",
        "1280x720x1",
        "auto",
        "1280x",
        "x720",
        " 1280x720",
        "1920x1080",
        None,
        1280,
    ]
    return [{"text": sample, "size": twe.parse_screen_size(sample)} for sample in samples]


def main():
    payload = {
        "translation": translation_cases(),
        "cull": cull_cases(),
        "cache": cache_cases(),
        "text": text_cases(),
        "debug_queue": debug_queue_case(),
        "briefing": briefing_cases(),
        "screen_size": [
            {"text": row["text"], "size": None if row["size"] is None else list(row["size"])}
            for row in screen_cases()
        ],
    }
    out = ROOT / "test" / "fixtures" / "chunk_5c_graphics.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload), encoding="utf-8")
    print("wrote", out)


if __name__ == "__main__":
    main()
