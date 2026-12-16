#!/usr/bin/env python3
"""Run the chunk 5D Python tools and write test/fixtures/chunk_5d.json.

pygame is not installed here. A stub is placed in sys.modules before the
tools are imported. Image sizes come from the PNG header, which is what
image_tool asks pygame for (get_size) when it names files.
"""

import importlib.util
import io
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import tempfile
import types

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CODE = os.path.join(REPO, "code")
DB = os.path.join(CODE, "data", "data.sqlite")
OUT = os.path.join(REPO, "test", "fixtures", "chunk_5d.json")

sys.path.insert(0, CODE)


def png_size(file_path):
    handle = open(file_path, "rb")
    header = handle.read(24)
    handle.close()
    if header[:8] != b"\x89PNG\r\n\x1a\n":
        return (0, 0)
    width = int.from_bytes(header[16:20], "big")
    height = int.from_bytes(header[20:24], "big")
    return (width, height)


class Surface(object):
    def __init__(self, size, flags=0):
        self.size = (size[0], size[1])

    def convert(self):
        return self

    def convert_alpha(self):
        return self

    def fill(self, color):
        return None

    def get_size(self):
        return self.size

    def get_rect(self):
        return types.SimpleNamespace(width=self.size[0], height=self.size[1])


class Font(object):
    def __init__(self, name, size):
        self.size = size

    def get_rect(self, text):
        # 7px per character. Both sides use this so fit/wrap can be compared.
        return types.SimpleNamespace(width=len(text) * 7, height=self.size)

    def render(self, text, fgcolor=None):
        width = len(text) * 7
        return Surface((width, self.size)), types.SimpleNamespace(width=width, height=self.size)

    def render_to(self, *args):
        return None


class Vector2(object):
    def __init__(self, x, y=None):
        if y is None:
            self.x = float(x[0])
            self.y = float(x[1])
        else:
            self.x = float(x)
            self.y = float(y)

    # pygame.math.Vector2.rotate: degrees, counterclockwise.
    def rotate(self, angle):
        import math
        rad = math.radians(angle)
        cos_a = math.cos(rad)
        sin_a = math.sin(rad)
        return Vector2(self.x * cos_a - self.y * sin_a, self.x * sin_a + self.y * cos_a)


def install_pygame():
    pygame = types.ModuleType("pygame")
    freetype = types.ModuleType("pygame.freetype")
    pygame.freetype = freetype
    pygame.surface = types.SimpleNamespace(Surface=Surface)
    pygame.Surface = Surface
    pygame.Rect = lambda x, y, w, h: types.SimpleNamespace(x=x, y=y, width=w, height=h)
    pygame.init = lambda: None
    pygame.DOUBLEBUF = 1073741824
    pygame.SRCALPHA = 65536
    pygame.key = types.SimpleNamespace(set_repeat=lambda *args: None, get_mods=lambda: 0, get_pressed=lambda: {})
    pygame.display = types.SimpleNamespace(set_mode=lambda *args: Surface(args[0]), set_caption=lambda *args: None)
    pygame.time = types.SimpleNamespace(Clock=lambda: types.SimpleNamespace(tick=lambda fps: 16))
    pygame.font = types.SimpleNamespace(get_default_font=lambda: "freesansbold.ttf")
    freetype.SysFont = lambda name, size: Font(name, size)
    freetype.init = lambda: None
    pygame.image = types.SimpleNamespace(load=lambda file_path: Surface(png_size(file_path)))
    pygame.math = types.SimpleNamespace(Vector2=Vector2)
    pygame.QUIT = 1
    pygame.KEYDOWN = 2
    pygame.TEXTINPUT = 3
    pygame.MOUSEWHEEL = 4
    pygame.MOUSEBUTTONDOWN = 5
    pygame.K_ESCAPE = 27
    pygame.K_BACKSPACE = 8
    pygame.K_RETURN = 13
    pygame.K_KP_ENTER = 271
    pygame.K_q = 113
    pygame.K_p = 112
    pygame.K_DOWN = 40
    pygame.K_UP = 38
    pygame.KMOD_SHIFT = 1
    pygame.KMOD_CTRL = 2
    pygame.KMOD_META = 4
    sys.modules["pygame"] = pygame
    sys.modules["pygame.freetype"] = freetype
    return pygame


def load_module(name, file_path):
    spec = importlib.util.spec_from_file_location(name, file_path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def capture(fn):
    buffer = io.StringIO()
    old = sys.stdout
    sys.stdout = buffer
    try:
        value = fn()
    finally:
        sys.stdout = old
    return value, buffer.getvalue().splitlines()


def to_json(value):
    if isinstance(value, tuple):
        return [to_json(item) for item in value]
    if isinstance(value, dict):
        out = {}
        for key in value:
            out[key] = to_json(value[key])
        return out
    if isinstance(value, list):
        return [to_json(item) for item in value]
    return value


def fresh_db():
    folder = tempfile.mkdtemp(prefix="twe5d-")
    dest = os.path.join(folder, "data.sqlite")
    shutil.copy(DB, dest)
    return dest


def count_name(db_path, name):
    connection = sqlite3.connect(db_path)
    count = connection.execute("SELECT COUNT(*) FROM names WHERE name=?", (name,)).fetchone()[0]
    connection.close()
    return count


def pen_of(db_path, name):
    connection = sqlite3.connect(db_path)
    value = connection.execute('SELECT "0" FROM projectile_data WHERE name=?', (name,)).fetchone()[0]
    connection.close()
    return value


def db_write():
    db_path = fresh_db()
    name = "ZZZ_PORT_5D"
    updated = name + "_UPD"
    out = {}
    connection = sqlite3.connect(db_path)
    connection.execute(
        "INSERT INTO names (ethnicity, name_type, name) VALUES (?,?,?)",
        ("test", "first", name),
    )
    out["self_uncommitted"] = connection.execute(
        "SELECT COUNT(*) FROM names WHERE name=?", (name,)
    ).fetchone()[0]
    out["other_uncommitted"] = count_name(db_path, name)
    connection.commit()
    out["other_committed"] = count_name(db_path, name)
    connection.execute("UPDATE names SET name=? WHERE name=?", (updated, name))
    out["other_during_update"] = count_name(db_path, updated)
    connection.commit()
    out["other_after_update"] = count_name(db_path, updated)
    connection.execute("DELETE FROM names WHERE name=?", (updated,))
    connection.close()
    out["after_rollback_delete"] = count_name(db_path, updated)

    projectile = "9mm_124"
    out["projectile"] = projectile
    out["pen_original"] = pen_of(db_path, projectile)
    row_con = sqlite3.connect(db_path)
    row_con.row_factory = sqlite3.Row
    cursor = row_con.cursor()
    cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
    out["tables"] = [record[0] for record in cursor.fetchall()]
    cursor.execute('SELECT id, "0", name FROM projectile_data WHERE name=?', (projectile,))
    named = cursor.fetchone()
    out["row_id"] = named["id"]
    out["row_pen_by_name"] = named["0"]
    out["row_index0"] = named[0]
    out["row_name"] = named["name"]
    star = row_con.execute("SELECT * FROM projectile_data WHERE name=?", (projectile,)).fetchone()
    out["star_pen"] = star["0"]
    out["star_id"] = star["id"]
    row_con.close()

    writer = sqlite3.connect(db_path)
    writer.execute('UPDATE projectile_data SET "0"=? WHERE name=?', (12345, projectile))
    out["pen_self"] = writer.execute(
        'SELECT "0" FROM projectile_data WHERE name=?', (projectile,)
    ).fetchone()[0]
    out["pen_other_uncommitted"] = pen_of(db_path, projectile)
    writer.close()
    out["pen_after_rollback"] = pen_of(db_path, projectile)
    writer = sqlite3.connect(db_path)
    writer.execute('UPDATE projectile_data SET "0"=? WHERE name=?', (12345, projectile))
    writer.commit()
    writer.close()
    out["pen_after_commit"] = pen_of(db_path, projectile)

    locked = sqlite3.connect(db_path)
    locked.execute("PRAGMA query_only = ON")
    try:
        locked.execute(
            "INSERT INTO names (ethnicity, name_type, name) VALUES (?,?,?)",
            ("test", "first", "ZZZ_PORT_5D_RO"),
        )
        out["query_only_raises"] = False
    except sqlite3.Error:
        out["query_only_raises"] = True
    locked.close()
    shutil.rmtree(os.path.dirname(db_path))
    return out


def main():
    install_pygame()
    squad = load_module("squad_data_tool", os.path.join(CODE, "tools", "squad_data_tool.py"))
    projectile = load_module("projectile_data_tool", os.path.join(CODE, "tools", "projectile_data_tool.py"))
    image = load_module("image_tool", os.path.join(CODE, "tools", "image_tool.py"))

    pure = {}
    pure["prettify_identity"] = {}
    for identity in (
        "german_kar98k",
        "soviet_t34",
        "civilian_man",
        "american_jeep",
        "man",
        "kar98k_sniper",
        "plain",
    ):
        pure["prettify_identity"][identity] = squad.prettify_identity(identity)

    pure["camo_base_name"] = {}
    for squad_name in (
        "German Rifle camo",
        "German Rifle camo1",
        "German Rifle camo12",
        "German Rifle camouflage",
        "German Rifle",
        "camo",
        "Something camo extra",
    ):
        pure["camo_base_name"][squad_name] = squad.camo_base_name(squad_name)

    pure["category_for_type"] = {}
    for unit_type in (
        "infantry",
        "motorized_infantry",
        "tank",
        "antitank_infantry",
        "medic",
        "recon",
        "artillery",
        "command",
        "mystery",
        "",
    ):
        pure["category_for_type"][unit_type] = squad.category_for_type(unit_type)

    pure["parse_count_list"] = []
    for text in (
        None,
        "",
        "German Rifle:2, Soviet T34:1",
        "Solo",
        "Bad:nope, Empty:, :3, Spaced Name:4",
        "One:2,Two:3",
    ):
        pure["parse_count_list"].append({
            "in": text,
            "out": squad.parse_count_list(text),
        })

    pure["split_members"] = []
    for text in (None, "", "german_kar98k, soviet_soldier", " a , , b "):
        pure["split_members"].append({"in": text, "out": squad.split_members(text)})

    pure["looks_like_display_name"] = {}
    for text in (None, "", "kar98k", "Sd.Kfz.251/21", "German Rifle", "MP40", "a b"):
        key = "null" if text is None else text
        pure["looks_like_display_name"][key] = squad.looks_like_display_name(text)

    bodies = {
        "spawn": 'spawn_object(world, [0, 0], "german_kar98k", False)\nspawn_object(world, coords, \'soviet_t34\')',
        "return": 'def create():\n    return _create(world, coords, "Sd.Kfz.251/21", "extra")\n',
        "else": "z.name = 'Kar98k'\nif ready:\n    add_standard_loadout(world, z, 'kar98k')\nelse:\n    add_standard_loadout(world, z, 'mp40')\n",
    }
    pure["spawn_identities"] = squad.spawn_identities(bodies["spawn"])
    pure["return_display_name"] = squad.return_display_name(bodies["return"])
    pure["bodies"] = bodies

    index = {
        "german_kar98k": {
            "identity": "german_kar98k",
            "file": "object_defs/humans/german/heer/german_kar98k.py",
            "literal_name": "Kar98k",
            "return_name": None,
            "parent": None,
            "skin_of": "",
            "spawns": ["kar98k"],
            "loadouts": ["kar98k"],
            "pistol": False,
            "alternatives": False,
            "flags": ["is_human"],
            "display": "Kar98k",
            "kind": "soldier",
            "gear": "",
        },
        "kar98k": {
            "identity": "kar98k",
            "file": "object_defs/weapons/guns/kar98k.py",
            "literal_name": "kar98k",
            "return_name": None,
            "parent": None,
            "skin_of": "",
            "spawns": [],
            "loadouts": [],
            "pistol": False,
            "alternatives": False,
            "flags": [],
            "display": "kar98k",
            "kind": "weapon",
            "gear": "",
        },
        "german_afv_crew_expert": {
            "identity": "german_afv_crew_expert",
            "file": "object_defs/humans/german/heer/german_afv_crew_expert.py",
            "literal_name": None,
            "return_name": None,
            "parent": None,
            "skin_of": "",
            "spawns": [],
            "loadouts": ["stg44", "mp40"],
            "pistol": True,
            "alternatives": True,
            "flags": ["is_human"],
            "display": "afv crew expert",
            "kind": "soldier",
            "gear": "",
        },
        "hull": {
            "identity": "hull",
            "file": "object_defs/vehicles/german/german_panzer_iv/german_panzer_iv_ausf_g.py",
            "literal_name": None,
            "return_name": "Panzer IV G",
            "parent": "soviet_t34",
            "skin_of": "soviet_t34",
            "spawns": ["soviet_t34", "hull"],
            "loadouts": [],
            "pistol": False,
            "alternatives": False,
            "flags": ["is_vehicle"],
            "display": None,
            "kind": "other",
            "gear": "",
        },
        "soviet_t34": {
            "identity": "soviet_t34",
            "file": "object_defs/vehicles/soviet/soviet_t34_76/soviet_t34_76_model_1943.py",
            "literal_name": "T-34",
            "return_name": None,
            "parent": None,
            "skin_of": "",
            "spawns": [],
            "loadouts": [],
            "pistol": False,
            "alternatives": False,
            "flags": ["is_vehicle"],
            "display": "T-34",
            "kind": "vehicle",
            "gear": "",
        },
    }
    # gear_text reads kind and display that load_object_index would have filled.
    # Call it the same way the tool does, on this hand-built index.
    pure["gear_text"] = {
        "german_kar98k": squad.gear_text(index["german_kar98k"], index),
        "german_afv_crew_expert": squad.gear_text(index["german_afv_crew_expert"], index),
        "hull": squad.gear_text(index["hull"], index),
    }
    pure["classify"] = {
        "soldier": squad.classify_object(index["german_kar98k"]),
        "weapon": squad.classify_object(index["kar98k"]),
        "vehicle": squad.classify_object(index["soviet_t34"]),
        "magazine": squad.classify_object({
            "file": "object_defs/weapons/magazines/kar98k_magazine.py",
            "flags": [],
        }),
    }
    pure["member_groups"] = squad.member_groups(
        ["german_kar98k", "german_kar98k", "missing_one", "soviet_t34"],
        index,
    )
    pure["same_piece"] = {
        "same": squad.same_piece("hull", "hull", index),
        "skin": squad.same_piece("hull", "soviet_t34", index),
        "other": squad.same_piece("german_kar98k", "soviet_t34", index),
    }
    pure["member_difference"] = {
        "same": squad.member_difference(["a", "b"], ["b", "a"], index),
        "order": squad.member_difference(["a", "b"], ["a", "b"], index),
        "skin": squad.member_difference(["hull"], ["soviet_t34"], index),
        "real": squad.member_difference(["german_kar98k", "extra"], ["german_kar98k"], index),
    }
    pure["chance_value"] = {
        "int": squad.chance_value({"chance_1944": 40}, "chance_1944"),
        "missing": squad.chance_value({}, "chance_1944"),
        "none": squad.chance_value({"chance_1944": None}, "chance_1944"),
        "text": squad.chance_value({"chance_1944": "nope"}, "chance_1944"),
        "zero": squad.chance_value({"chance_1944": 0}, "chance_1944"),
    }
    pure["chance_color"] = {}
    for value in (None, 0, 10, 20, 35, 50, 80, 100, 140):
        key = "null" if value is None else str(value)
        pure["chance_color"][key] = list(squad.chance_color(value))
    pure["readable_ink"] = {
        "pale": list(squad.readable_ink((232, 230, 224))),
        "deep": list(squad.readable_ink((36, 72, 112))),
    }

    font = Font(None, 14)
    pure["fit_text"] = {
        "short": squad.fit_text(font, "kar98k", 200),
        "long": squad.fit_text(font, "german_panzerjager_tiger_p_elefant", 40),
        "none": squad.fit_text(font, None, 40),
        "empty": squad.fit_text(font, "", 40),
    }
    pure["wrap_text"] = squad.wrap_text(font, "alpha beta gamma delta epsilon zeta eta", 50)

    copy_path = fresh_db()
    projectiles, projectile_log = capture(lambda: projectile.load_projectiles(copy_path))
    squads, squad_log = capture(lambda: squad.load_squads(copy_path))
    shutil.rmtree(os.path.dirname(copy_path))

    missing_log = {}
    for label, fn in (
        ("projectile", lambda: projectile.load_projectiles(os.path.join(REPO, "no-such-data.sqlite"))),
        ("squad", lambda: squad.load_squads(os.path.join(REPO, "no-such-data.sqlite"))),
    ):
        buffer = io.StringIO()
        old = sys.stdout
        sys.stdout = buffer
        code = None
        try:
            fn()
        except SystemExit as exc:
            code = exc.code
        finally:
            sys.stdout = old
        missing_log[label] = {"code": code, "lines": buffer.getvalue().splitlines()}

    logic = {}
    review = projectile.ProjectileReview.__new__(projectile.ProjectileReview)
    review.rows = projectiles
    review.by_name = {}
    for row in projectiles:
        review.by_name[row["name"]] = row
    review.filter_text = ""
    review.filter_use = "all"
    review.filter_size = "all"
    review.mode = "curves"
    review.armor_guides = True
    review.plotted = []
    review.focus_name = None
    review.sort_column = "diameter"
    review.sort_reverse = False
    review.scroll = 0
    review.status = ""
    review.hover_distance = None
    review.plot_box = None
    review.y_max = None
    review.hot = []
    review.quit = False
    review.filter_text = "7.92"
    logic["filtered_792"] = [row["name"] for row in review.filtered_rows()]
    review.filter_text = ""
    review.filter_size = "cannon"
    review.set_sort("0")
    logic["cannon_by_pen0"] = [row["name"] for row in review.filtered_rows()[:8]]
    logic["sort_reverse"] = review.sort_reverse
    review.plot_only(projectiles[0]["name"])
    for row in projectiles[1:14]:
        review.plot_toggle(row["name"])
    logic["plotted"] = list(review.plotted)
    logic["plot_status"] = review.status
    review.filter_text = "this-matches-nothing-5d"
    review.plot_visible()
    logic["plot_visible_status"] = review.status
    logic["axis"] = {}
    for peak in (0, 1, 4, 19, 20, 96, 237, 250, 400, 1000):
        logic["axis"][str(peak)] = {
            "max": projectile.axis_max(peak),
            "step": projectile.y_tick_step(projectile.axis_max(peak)),
        }
    logic["series_end"] = {
        "zeros": projectile.series_end([0, 0, 0]),
        "drop": projectile.series_end([10, 5, 0, 0]),
        "hold": projectile.series_end([10, 5, 1]),
    }
    logic["heat"] = {}
    for value in (None, -1, 0, 7, 15, 27, 40, 80, 130, 200, 250, 400):
        key = "null" if value is None else str(value)
        logic["heat"][key] = list(projectile.heat_color(value))
    logic["diameter"] = {}
    for value in (88, 7.62, 7.5, 7.60, 14.5, 0, 100):
        logic["diameter"][str(value)] = projectile.format_diameter(value)
    box = types.SimpleNamespace(
        x=100, y=50, width=500, height=200, left=100, right=600, top=50, bottom=250,
        collidepoint=lambda pos: 100 <= pos[0] <= 600 and 50 <= pos[1] <= 250,
    )
    logic["hover"] = [
        review.hover_column((100, 100)),
        review.hover_column((350, 100)),
        review.hover_column((600, 100)),
        review.hover_column((0, 0)),
    ]
    review.plot_box = box
    logic["hover_with_box"] = review.hover_column((350, 120))
    logic["chart_point"] = list(review.chart_point(box, 250, 1000, 80))
    logic["flags"] = {}
    for row in projectiles:
        flags = projectile.curve_flags(row)
        if flags:
            logic["flags"][row["name"]] = flags

    squad_logic = {}
    browser = squad.SquadReview.__new__(squad.SquadReview)
    browser.rows = squads
    browser.by_name = {}
    for row in squads:
        browser.by_name[row["key"]] = row
    browser.filter_text = ""
    browser.filter_faction = "all"
    browser.filter_category = "all"
    browser.filter_year = "any"
    browser.mode = "roster"
    browser.compared = []
    browser.focus_name = None
    browser.sort_column = "name"
    browser.sort_reverse = False
    browser.scroll = 0
    browser.status = ""
    browser.hot = []
    browser.quit = False
    browser.filter_faction = "german"
    browser.filter_category = "tanks"
    squad_logic["german_tanks"] = [row["key"] for row in browser.filtered_rows()]
    browser.filter_faction = "all"
    browser.filter_category = "all"
    browser.filter_year = "1944"
    browser.set_sort("cost")
    squad_logic["cost_1944_head"] = [row["key"] for row in browser.filtered_rows()[:6]]
    squad_logic["cost_reverse"] = browser.sort_reverse
    browser.filter_text = "kar98k"
    squad_logic["search"] = [row["key"] for row in browser.filtered_rows()]
    browser.filter_text = ""
    browser.filter_year = "any"
    for row in browser.filtered_rows()[:10]:
        browser.show_toggle(row["key"])
    squad_logic["compared"] = list(browser.compared)
    squad_logic["compare_status"] = browser.status

    # image tool: file names from a real walk, plus the rotation math.
    image_lines = {}
    buffer = io.StringIO()
    old = sys.stdout
    sys.stdout = buffer
    try:
        tool = image.ImageTool((1200, 900))
    finally:
        sys.stdout = old
    image_lines["load_log"] = buffer.getvalue().splitlines()
    image_lines["keys"] = list(tool.images.keys())
    image_lines["scale"] = tool.scale
    image_lines["zoom_len"] = len(tool.zoom_levels)
    image_lines["guide_mode"] = tool.guide_mode
    image_lines["background"] = list(tool.background_color)

    rotations = []
    for vector, angle in (
        ([10, 0], 0),
        ([10, 0], 90),
        ([-60.4, 2.8], 0),
        ([3, 4], 15),
        ([0, 0], 45),
        ([8, -2], -90),
    ):
        rotations.append({
            "vector": vector,
            "angle": angle,
            "out": tool.get_vector_rotation(vector, angle),
        })
    image_lines["rotations"] = rotations

    parent = image.ImageObject(["hull"], 90)
    parent.world_coords = [100.0, 50.0]
    parent.rotation_angle = 90
    tool.image_objects = [parent]
    tool.base_object = parent
    image_lines["offset_to_world"] = tool.offset_to_world(parent, [-60.4, 2.8])
    child = image.ImageObject(["turret"], 0)
    child.offset_parent = parent
    child.world_coords = tool.offset_to_world(parent, [-60.4, 2.8])
    image_lines["world_to_offset"] = tool.world_to_offset(child)
    image_lines["facing"] = tool.facing(child)
    image_lines["format_pair"] = [
        tool.format_pair([0, 1]),
        tool.format_pair([-60.4, 2.75]),
        tool.format_pair([1.25, 1.35]),
    ]
    image_lines["point_toward"] = [
        list(tool.point_toward((0, 0), (10, 0), 3)),
        list(tool.point_toward((0, 0), (0, 0), 3)),
        list(tool.point_toward((5, 5), (5, 5), 1)),
    ]
    image_lines["distance"] = [
        tool.get_distance([0, 0], [3, 4], False),
        tool.get_distance([0, 0], [3, 4], True),
    ]
    used = set()
    image_lines["labels"] = [
        tool.unique_label("hull", used),
        tool.unique_label("hull", used),
        tool.unique_label("hull", used),
    ]
    image_lines["crew_image"] = {
        "soviet_t34": tool.crew_image_name("soviet_t34"),
        "civilian_man": tool.crew_image_name("civilian_man"),
        "german_tiger": tool.crew_image_name("german_tiger"),
        "other_soviet_tank": tool.crew_image_name("camo_soviet_tank"),
    }
    scales = [tool.scale]
    adjusts = [tool.view_adjust]
    for _ in range(3):
        tool.zoom_in()
        scales.append(tool.scale)
        adjusts.append(tool.view_adjust)
    for _ in range(5):
        tool.zoom_out()
        scales.append(tool.scale)
        adjusts.append(tool.view_adjust)
    image_lines["zoom_scales"] = scales
    image_lines["zoom_adjust"] = adjusts

    wo = image.ImageObject(["hull"], 0)
    wo.image_center = [32.0, 32.0]
    wo.image_rotation_offset = [4.0, -2.0]
    wo.image_size = [64, 64]
    tool.update_image_blit_offset(wo, 2.5, 90)
    image_lines["blit_90"] = wo.image_blit_offset
    tool.update_image_blit_offset(wo, 1.0, 0)
    image_lines["blit_0"] = wo.image_blit_offset
    wo.image_rotation_offset = [0, 0]
    tool.update_image_blit_offset(wo, 2.0, 45)
    image_lines["blit_zero_offset"] = wo.image_blit_offset

    tool.image_objects = []
    tool.base_object = None
    tool.selected_object = None
    base = tool.add_image_object(["hull"], "base", "hull", [0.0, 0.0], image_rotation_offset=[1, 2])
    turret = tool.add_image_object(
        ["turret"], "turret", "turret", tool.offset_to_world(base, [10, -4]),
        offset_parent=base, def_position_offset=[10, -4],
    )
    tool.place_object(turret, [30.0, 5.0])
    tool.sync_attached()
    # the turret was dragged conceptually; sync keeps local_offset
    image_lines["placed_offset"] = turret.local_offset
    image_lines["config_base"] = tool.config_lines(base)
    image_lines["config_turret"] = tool.config_lines(turret)
    tool.selected_object = turret
    tool.rotate_selected(-90)
    image_lines["rotated"] = turret.rotation_angle
    tool.selected_object = base
    tool.rotate_selected(90)
    image_lines["base_rotated"] = base.rotation_angle
    image_lines["base_facing"] = tool.facing(base)

    # registry walk. The Python registry is whatever import created; replace it.
    import engine.object_registry as registry
    saved = dict(registry.OBJECT_REGISTRY)
    registry.OBJECT_REGISTRY.clear()
    for key in ("alpha_gun", "alpha_gun_camo", "beta_tank", "zebra"):
        registry.OBJECT_REGISTRY[key] = None
    resolve = []
    for arg in ("alpha_gun", "gun", "nope", "ALPHA"):
        value, lines = capture(lambda arg=arg: image.resolve_object_type(arg))
        similar = []
        for line in lines:
            if line.startswith("  "):
                similar.append(line[2:])
        resolve.append({
            "arg": arg,
            "result": value,
            "similar": similar,
            "error": lines[0] if lines else "",
        })
    folder = tempfile.mkdtemp(prefix="twe5d-def-")
    samples = {
        "stem_match.py": '@register_object("other")\n\n@register_object("stem_match")\npass\n',
        "first_only.py": '@register_object("first_widget")\npass\n',
        "empty.py": "x = 1\n",
    }
    for filename, text in samples.items():
        file_path = os.path.join(folder, filename)
        handle = open(file_path, "w", encoding="utf-8")
        handle.write(text)
        handle.close()
        value, lines = capture(lambda file_path=file_path: image.resolve_object_type(file_path))
        resolve.append({
            "file": filename,
            "text": text,
            "result": value,
            "error_has_register": "no @register_object" in "\n".join(lines),
        })
    registry.OBJECT_REGISTRY.clear()
    registry.OBJECT_REGISTRY.update(saved)
    image_lines["resolve"] = resolve
    shutil.rmtree(folder)

    query_dir = tempfile.mkdtemp(prefix="twe5d-query-")
    shutil.copy(DB, os.path.join(query_dir, "data.sqlite"))
    completed = subprocess.run(
        [sys.executable, os.path.join(CODE, "data", "query_check.py")],
        cwd=query_dir,
        capture_output=True,
        text=True,
    )
    shutil.rmtree(query_dir)

    payload = {
        "pure": to_json(pure),
        "projectiles": to_json(projectiles),
        "projectile_log": projectile_log,
        "squads": to_json(squads),
        "squad_log": squad_log,
        "missing": missing_log,
        "logic": to_json(logic),
        "squad_logic": to_json(squad_logic),
        "image": to_json(image_lines),
        "db_write": db_write(),
        "query_check_stdout": completed.stdout,
        "query_check_code": completed.returncode,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    handle = open(OUT, "w", encoding="utf-8")
    json.dump(payload, handle)
    handle.close()
    print("wrote", OUT, "projectiles", len(projectiles), "squads", len(squads))


if __name__ == "__main__":
    main()
