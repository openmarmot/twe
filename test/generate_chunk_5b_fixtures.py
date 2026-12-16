"""Parity fixtures for chunk 5B: map generator, world builder, strategic map.

The Python here is the spec. test/chunk_5b.test.ts repeats the same seeds,
fakes, and call order.
"""

import ast
import base64
import io
import json
import os
import random
import sys
import tempfile
from contextlib import redirect_stdout
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

import engine.log as log
import engine.map_generator as map_generator
import engine.world_builder as world_builder
from engine.map_object import MapObject
from engine.map_square import MapSquare
from engine.strategic_map import StrategicMap


def top_names(path):
    tree = ast.parse(Path(path).read_text())
    names = []
    for node in tree.body:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            names.append(node.name)
        elif isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name):
                    names.append(target.id)
        elif isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name):
            names.append(node.target.id)
    return names


def class_methods(path, class_name):
    tree = ast.parse(Path(path).read_text())
    for node in tree.body:
        if isinstance(node, ast.ClassDef) and node.name == class_name:
            return [n.name for n in node.body if isinstance(n, ast.FunctionDef)]
    return []


def snap_obj(obj):
    return {
        "id": obj.world_builder_identity,
        "name": obj.name,
        "coords": [obj.world_coords[0], obj.world_coords[1]],
        "rot": obj.rotation,
        "inv": list(obj.inventory),
    }


def logs_since(start):
    out = []
    for entry in log.data_log[start:]:
        out.append({
            "classification": entry["classification"],
            "data": entry["data"],
        })
    return out


def materialize(value):
    if isinstance(value, list):
        return [materialize(item) for item in value]
    if isinstance(value, dict) and "coords" in value and "inv" in value and "id" in value:
        return MapObject(value["id"], value["name"], list(value["coords"]), value["rot"], list(value["inv"]))
    return value


def run_map_case(fn_name, seed, args):
    random.seed(seed)
    start = len(log.data_log)
    buf = io.StringIO()
    with redirect_stdout(buf):
        result = getattr(map_generator, fn_name)(*materialize(args))
    return {
        "fn": fn_name,
        "seed": seed,
        "args": args,
        "objects": [snap_obj(obj) for obj in result],
        "logs": logs_since(start),
        "stdout": buf.getvalue(),
    }


def building(identity, name, coords, rotation):
    return snap_obj(MapObject(identity, name, coords, rotation, []))


class FakeWorld(object):
    def __init__(self):
        self.world_areas = []
        self.add_queue = []
        self.tactical_ai = {
            "german": SimpleNamespace(initial_controlled_world_areas=None),
            "soviet": SimpleNamespace(initial_controlled_world_areas=None),
            "american": SimpleNamespace(initial_controlled_world_areas=None),
        }
        self.started = False
        self.grid_manager = self
        self._objects = []

    def process_add_remove_queue(self):
        self._objects = list(self.add_queue)

    def get_all_objects(self):
        return self._objects

    def start(self):
        self.started = True


def snap_wo(obj):
    inv = []
    if hasattr(obj.ai, "inventory"):
        for item in obj.ai.inventory:
            inv.append({
                "id": item.world_builder_identity,
                "rot": item.rotation_angle,
                "name": item.name,
            })
    return {
        "id": obj.world_builder_identity,
        "name": obj.name,
        "coords": [obj.world_coords[0], obj.world_coords[1]],
        "rot": obj.rotation_angle,
        "inv": inv,
        "no_save": obj.no_save,
    }


def snap_area(area):
    return {
        "name": area.name,
        "area_type": area.area_type,
        "coords": [area.world_coords[0], area.world_coords[1]],
    }


class Graphics(object):
    def __init__(self):
        self.quit = False
        self.mode = 0
        self.calls = []
        self.world = None

    def load_world(self, faction, name, objects, defending):
        self.calls.append([faction, name, defending, len(objects)])


def snap_square(square):
    return {
        "name": square.name,
        "screen": [square.screen_coords[0], square.screen_coords[1]],
        "north": None if square.north is None else square.north.name,
        "south": None if square.south is None else square.south.name,
        "west": None if square.west is None else square.west.name,
        "east": None if square.east is None else square.east.name,
        "airport": square.airport,
        "rail_yard": square.rail_yard,
        "town": square.town,
        "control": square.map_control,
        "image_index": square.image_index,
        "german": square.german_count,
        "soviet": square.soviet_count,
        "american": square.american_count,
        "civilian": square.civilian_count,
        "hostile": square.hostile_count,
        "identities": [obj.world_builder_identity for obj in square.map_objects],
    }


def snap_banks(sm):
    banks = []
    for name, bank in sm.banks.items():
        accounts = []
        for number, holdings in bank.accounts.items():
            accounts.append([str(number), holdings])
        banks.append({
            "name": bank.name,
            "currencies": list(bank.currencies_accepted),
            "commodities": list(bank.commodities_accepted),
            "factions": list(bank.factions_accepted),
            "markup": bank.exchange_markup,
            "internal": bank.bank_internal_account,
            "increment": bank.account_increment,
            "accounts": accounts,
        })
    return banks


def snap_ai(sm):
    out = []
    for faction, ai in sm.strategic_ai.items():
        out.append({
            "faction": ai.faction,
            "bank": ai.treasury_bank_name,
            "account": ai.treasury_account_number,
        })
    return out


def main():
    code = ROOT / "code"
    map_cases = []
    warehouses = [
        building("warehouse", "old warehouse", [100, -40], 0),
        building("square_building", "house", [-15, 25], 90),
        building("hangar", "hangar", [0, 0], 0),
    ]
    map_cases.append(run_map_case("generate_civilians", 1, [warehouses]))
    map_cases.append(run_map_case("generate_civilians", 2, [[]]))
    map_cases.append(run_map_case("generate_civilians", 3, [[building("hangar", "h", [5, 5], 0)]]))
    map_cases.append(run_map_case("generate_clutter", 4, [warehouses]))
    map_cases.append(run_map_case("generate_clutter", 5, [[]]))
    map_cases.append(run_map_case("generate_road", 6, [[0, 0], [1000, 0], "road_300", 300, "start"]))
    map_cases.append(run_map_case("generate_road", 7, [[0, 0], [1000, 400], "road_300", 300, "end"]))
    map_cases.append(run_map_case("generate_road", 8, [[5, 5], [5.2, 5.1], "road_300", 300]))
    map_cases.append(run_map_case("generate_road", 9, [[0, 0], [0, 0], "road_300", 300, "end"]))
    towns = [
        building("world_area_town", "north", [0, 400], 0),
        building("world_area_town", "south", [800, -200], 0),
        building("world_area_town", "east", [1500, 50], 0),
    ]
    map_cases.append(run_map_case("generate_dynamic_roads", 10, [[]]))
    map_cases.append(run_map_case("generate_dynamic_roads", 11, [[towns[0]]]))
    map_cases.append(run_map_case("generate_dynamic_roads", 12, [towns]))
    aligned = [
        building("world_area_town", "a", [0, 10], 0),
        building("world_area_town", "b", [600, 10.4], 0),
    ]
    map_cases.append(run_map_case("generate_dynamic_roads", 13, [aligned]))
    map_cases.append(run_map_case("generate_map_area_airport", 14, [[10, 20], "field"]))
    map_cases.append(run_map_case("generate_map_area_rail_yard", 15, [[-30, 40], "yard"]))
    map_cases.append(run_map_case("generate_map_area_town", 16, [[0, 0], "village"]))
    map_cases.append(run_map_case("generate_map_area_town", 17, [[120, -80], "mill"]))
    veg_objects = [
        building("warehouse", "old warehouse", [0, 0], 90),
        building("road_300", "road_300", [0, 200], 0),
        building("square_building", "house", [400, 50], 180),
    ]
    map_cases.append(run_map_case("generate_vegetation", 18, [veg_objects, 1500]))
    map_cases.append(run_map_case("generate_vegetation", 19, [[], 800]))
    map_cases.append(run_map_case("generate_map", 20, [[]]))
    map_cases.append(run_map_case("generate_map", 21, [["town"]]))
    map_cases.append(run_map_case("generate_map", 22, [["rail_yard"]]))
    map_cases.append(run_map_case("generate_map", 23, [["airport"]]))
    map_cases.append(run_map_case("generate_map", 24, [["town", "airport", "rail_yard"]]))

    parse_squad = []
    for text in [
        None,
        "",
        "   ",
        "German 1944 Rifle",
        "German 1944 Rifle:2, Soviet 1944 SMG:1",
        "German 1944 Rifle:nope, Not A Squad:2, German 1944 Rifle:0, , Soviet 1944 Rifle:3",
        "German 1944 Rifle:2:extra",
    ]:
        start = len(log.data_log)
        buf = io.StringIO()
        with redirect_stdout(buf):
            result = world_builder.parse_squad_list(text)
        parse_squad.append({
            "text": text,
            "squads": result,
            "logs": logs_since(start),
            "stdout": buf.getvalue(),
        })

    parse_areas = []
    for text in [None, "", "   ", "TOWN, airport", "foo", "town,,rail_yard", "Town, mystery, AIRPORT"]:
        start = len(log.data_log)
        buf = io.StringIO()
        with redirect_stdout(buf):
            result = world_builder.parse_map_areas(text)
        parse_areas.append({
            "text": text,
            "areas": result,
            "logs": logs_since(start),
            "stdout": buf.getvalue(),
        })

    counts = {
        "German 1944 Rifle": 2,
        "Soviet 1944 SMG": 1,
        "Nope Squad": 4,
        "German Medic": 1,
    }
    filtered = {
        "german": world_builder.filter_squad_counts(counts, "german"),
        "soviet": world_builder.filter_squad_counts(counts, "soviet"),
        "american": world_builder.filter_squad_counts(counts, "american"),
        "empty": world_builder.filter_squad_counts({}, "german"),
        "none": world_builder.filter_squad_counts(None, "german"),
    }
    buf = io.StringIO()
    with redirect_stdout(buf):
        world_builder.print_quick_battle_squad_summary(
            1944,
            ["German 1944 Rifle", "German 1944 Rifle", "Soviet 1944 SMG", "Nope Squad"],
            ["German Medic", "German 1944 Rifle"],
            title="Practice",
        )
    summary_stdout = buf.getvalue()

    pointer_world = FakeWorld()
    source = [4, 5]
    world_builder.spawn_map_pointer(pointer_world, source, "normal")
    source[0] = 99
    world_builder.spawn_map_pointer(pointer_world, [1, 2], "blue")
    world_builder.spawn_map_pointer(pointer_world, [8, 9], "orange")
    world_builder.spawn_map_pointer(pointer_world, [3, 3], "red")
    pointers = []
    for obj in pointer_world.add_queue:
        pointers.append({
            "images": list(obj.image_list),
            "render_level": obj.render_level,
            "is_map_pointer": obj.is_map_pointer,
            "target": list(obj.ai.target_coords),
        })

    random.seed(30)
    start = len(log.data_log)
    buf = io.StringIO()
    convert_world = FakeWorld()
    convert_inputs = [
        MapObject("world_area_town", "hamlet", [5, 6], 0, []),
        MapObject("crate", "supply", [8, 9], 40, ["bandage", "bandage"]),
        MapObject("not_a_real_object", "ghost", [1, 1], 15, []),
        MapObject("warehouse", "none", [3, 4], 10, []),
        MapObject("warehouse", "", [7, 8], 20, []),
    ]
    with redirect_stdout(buf):
        world_builder.convert_map_objects_to_world_objects(convert_world, convert_inputs)
    convert_snap = {
        "areas": [snap_area(area) for area in convert_world.world_areas],
        "objects": [snap_wo(obj) for obj in convert_world.add_queue],
        "logs": logs_since(start),
        "stdout": buf.getvalue(),
    }
    back_square = MapSquare("A0", [0, 0])
    world_builder.convert_world_objects_to_map_objects(convert_world, back_square)
    convert_back = [snap_obj(obj) for obj in back_square.map_objects]

    random.seed(31)
    dynamic_world = FakeWorld()
    world_builder.generate_dynamic_world_areas(dynamic_world)
    dynamic_areas = [snap_area(area) for area in dynamic_world.world_areas]

    load_world_cases = []
    for seed, faction, objects in [
        (32, "german", [MapObject("world_area_town", "hold", [12, 13], 0, [])]),
        (33, "mixed", [MapObject("world_area_airport", "strip", [1, 2], 0, [])]),
        (34, "none", []),
        (35, "contested", [MapObject("crate", "", [2, 3], 5, [])]),
    ]:
        random.seed(seed)
        start = len(log.data_log)
        buf = io.StringIO()
        host = FakeWorld()
        with redirect_stdout(buf):
            world_builder.load_world(host, objects, faction)
        controlled = host.tactical_ai["german"].initial_controlled_world_areas
        load_world_cases.append({
            "seed": seed,
            "faction": faction,
            "started": host.started,
            "areas": [snap_area(area) for area in host.world_areas],
            "objects": [snap_wo(obj) for obj in host.add_queue],
            "controlled": None if controlled is None else [snap_area(area) for area in controlled],
            "logs": logs_since(start),
            "stdout": buf.getvalue(),
        })

    def run_assemble(seed, fn, args):
        random.seed(seed)
        start = len(log.data_log)
        buf = io.StringIO()
        container = [None]
        with redirect_stdout(buf):
            if fn == "assemble_battle_map_objects":
                result = world_builder.assemble_battle_map_objects(*args)
            else:
                getattr(world_builder, fn)(*args, container)
                result = container[0]
        return {
            "fn": fn,
            "seed": seed,
            "args": args,
            "name": result["name"],
            "year": result["year"],
            "defending_faction": result["defending_faction"],
            "objects": [snap_obj(obj) for obj in result["map_objects"]],
            "logs": logs_since(start),
            "stdout": buf.getvalue(),
        }

    assemble_cases = [
        run_assemble(40, "assemble_battle_map_objects", [
            ["rail_yard"], ["German 1944 Rifle"], ["Soviet 1944 SMG"], "german", "Drill", 1944,
        ]),
        run_assemble(41, "assemble_battle_map_objects", [
            [], [], [], "none", "Empty", 1945,
        ]),
        run_assemble(42, "load_quick_battle_from_forces", [{
            "year": "1944",
            "map_areas": ["town"],
            "squads": ["German 1944 Rifle"],
            "reinforcement_squads": ["Soviet 1944 SMG"],
            "defending_faction": "soviet",
        }]),
        run_assemble(43, "load_quick_battle_from_forces", [None]),
        run_assemble(44, "load_quick_battle_from_forces", [{
            "year": "nope",
            "map_areas": [],
            "squads": None,
            "reinforcement_squads": None,
        }]),
        run_assemble(45, "load_custom_scenario_map_objects", [
            "nope", ["German 1944 Rifle", "German Medic"], ["Soviet 1944 SMG"],
        ]),
        run_assemble(46, "load_scenario_map_objects", [{
            "year": 1944,
            "name": "Crossroads",
            "defending_faction": "german",
            "attacking_faction": "soviet",
            "german_squads": "German 1944 Rifle:1",
            "soviet_squads": "Soviet 1944 SMG:1",
            "german_random_points": 0,
            "soviet_random_points": 0,
            "map_areas": "town",
        }]),
        run_assemble(47, "load_quick_battle_map_objects", ["4"]),
    ]

    # --- strategic map ---
    schema_dir = tempfile.mkdtemp(prefix="twe5b-schema-")
    schema_path = os.path.join(schema_dir, "schema.sqlite")
    graphics = Graphics()
    campaign = StrategicMap(graphics)
    campaign.save_file_name = schema_path
    campaign.create_new_save_file()
    schema_bytes = Path(schema_path).read_bytes()
    campaign.create_map_squares()
    schema_squares = [snap_square(square) for square in campaign.map_squares]

    random.seed(42)
    campaign.generate_initial_map_features()
    features = [snap_square(square) for square in campaign.map_squares]
    campaign.generate_initial_civilians()
    civilians = []
    for square in campaign.map_squares:
        for obj in square.map_objects:
            civilians.append({
                "square": square.name,
                "id": obj.world_builder_identity,
                "name": obj.name,
                "coords": [obj.world_coords[0], obj.world_coords[1]],
                "rot": obj.rotation,
            })
    campaign.create_banks()
    campaign.create_strategic_ai()
    banks_before_save = snap_banks(campaign)
    ai_before_save = snap_ai(campaign)
    campaign.generate_initial_units()
    units = [snap_square(square) for square in campaign.map_squares]
    campaign.advance_turn()
    after_advance = [snap_square(square) for square in campaign.map_squares]
    campaign.handle_keydown("esc")
    menu = {
        "active_menu": campaign.strategic_menu.active_menu,
        "menu_state": campaign.strategic_menu.menu_state,
        "text": list(campaign.strategic_menu.text_queue),
    }
    campaign.load_world(campaign.map_squares[0], "german")
    load_call = graphics.calls[-1]

    pop_dir = tempfile.mkdtemp(prefix="twe5b-pop-")
    pop_path = os.path.join(pop_dir, "pop.sqlite")
    pop_graphics = Graphics()
    populated = StrategicMap(pop_graphics)
    populated.map_size = 2
    populated.save_file_name = pop_path
    populated.create_new_save_file()
    populated.create_map_squares()
    populated.map_squares[0].map_objects.append(MapObject("warehouse", "old", [10, 20], 90, []))
    populated.map_squares[0].map_objects.append(MapObject("road_300", "road_300", [1.5, -2.25], 12.5, ["bandage", "crate"]))
    populated.map_squares[1].map_objects.append(MapObject("german_kar98k", "rifle", [0, 0], 0, []))
    populated.map_squares[3].map_objects.append(MapObject("soviet_mosin_nagant", "rifle", [4, 5], 180, ["ppsh41"]))
    populated.create_banks()
    populated.create_strategic_ai()
    populated.save_everything()
    pop_bytes = Path(pop_path).read_bytes()
    small_dir = tempfile.mkdtemp(prefix="twe5b-small-")
    small_path = os.path.join(small_dir, "small.sqlite")
    small = StrategicMap(Graphics())
    small.map_size = 1
    small.save_file_name = small_path
    small.create_new_save_file()
    small.create_map_squares()
    small.map_squares[0].map_objects.append(MapObject("warehouse", "old", [10, 20], 90, []))
    small.map_squares[0].map_objects.append(MapObject("road_300", "road_300", [1.5, -2.25], 12.5, ["bandage", "crate"]))
    small.save_all_maps()
    small_bytes = Path(small_path).read_bytes()
    reloaded_graphics = Graphics()
    reloaded = StrategicMap(reloaded_graphics)
    reloaded.load_campaign_from_save(pop_path)
    reloaded_state = {
        "squares": [snap_square(square) for square in reloaded.map_squares],
        "banks": snap_banks(reloaded),
        "ai": snap_ai(reloaded),
    }

    random.seed(99)
    name_graphics = Graphics()
    namer = StrategicMap(name_graphics)
    filename = namer.generate_save_filename()
    filename_short = namer.generate_save_filename(3)
    filename_parts = {
        "random8": filename.rsplit("_", 1)[1].replace(".sqlite", ""),
        "random3": filename_short.rsplit("_", 1)[1].replace(".sqlite", ""),
        "prefix8": filename.startswith("saves/save_"),
        "prefix3": filename_short.startswith("saves/save_"),
    }

    # auto resolve on a hand-built contested pair
    random.seed(50)
    resolve_graphics = Graphics()
    resolver = StrategicMap(resolve_graphics)
    left = MapSquare("A0", [0, 0])
    right = MapSquare("B0", [65, 0])
    left.east = right
    right.west = left
    left.map_objects = [
        MapObject("german_kar98k", "a", [0, 0], 0, []),
        MapObject("german_kar98k", "b", [1, 0], 0, []),
        MapObject("german_mp40", "c", [2, 0], 0, []),
        MapObject("soviet_mosin_nagant", "d", [3, 0], 0, []),
        MapObject("crate", "box", [4, 0], 0, []),
    ]
    right.map_objects = [
        MapObject("german_kar98k", "e", [0, 0], 0, []),
        MapObject("soviet_ppsh41", "f", [1, 0], 0, []),
    ]
    resolver.map_squares = [left, right]
    buf = io.StringIO()
    with redirect_stdout(buf):
        resolver.auto_resolve_battles()
    auto_resolve = {
        "squares": [snap_square(square) for square in resolver.map_squares],
        "stdout": buf.getvalue(),
    }

    # unload into a prepared square and save
    unload_dir = tempfile.mkdtemp(prefix="twe5b-unload-")
    unload_path = os.path.join(unload_dir, "unload.sqlite")
    unload_graphics = Graphics()
    unloader = StrategicMap(unload_graphics)
    unloader.map_size = 1
    unloader.save_file_name = unload_path
    unloader.create_new_save_file()
    unloader.create_map_squares()
    unloader.create_banks()
    unloader.create_strategic_ai()
    host = FakeWorld()
    host.world_areas.append(SimpleNamespace(
        area_type="town", name="kept", world_coords=[9, 8],
    ))
    host.world_areas.append(SimpleNamespace(
        area_type="dynamic", name="west", world_coords=[-5000, 0],
    ))
    kept = SimpleNamespace(
        world_builder_identity="crate",
        name="supply",
        world_coords=[3, 4],
        no_save=False,
        ai=SimpleNamespace(inventory=[
            SimpleNamespace(world_builder_identity="bandage"),
        ]),
    )
    skipped = SimpleNamespace(
        world_builder_identity="spark",
        name="spark",
        world_coords=[1, 1],
        no_save=True,
        ai=SimpleNamespace(),
    )
    host._objects = [kept, skipped]
    unload_graphics.world = SimpleNamespace(map_square_name="A0")
    # grid_manager is host itself
    unload_graphics.world.grid_manager = host
    # convert reads world.world_areas and world.grid_manager
    unload_graphics.world.world_areas = host.world_areas
    unload_graphics.world.grid_manager = host
    unloader.graphics_engine = unload_graphics
    # FakeWorld.get_all_objects is used via grid_manager
    unloader.unload_world()
    unload_bytes = Path(unload_path).read_bytes()
    unload_state = {
        "mode": unload_graphics.mode,
        "menu": unloader.strategic_menu.active_menu,
        "text": list(unloader.strategic_menu.text_queue),
        "squares": [snap_square(square) for square in unloader.map_squares],
    }

    lists = {}
    for name in top_names(code / "engine" / "world_builder.py"):
        if name.startswith("list_") or name.startswith("quick_battle") or name in (
            "REINFORCEMENT_MAP_COORDS", "QUICK_BATTLE_REINFORCEMENT_FRACTION",
        ):
            value = getattr(world_builder, name)
            if isinstance(value, tuple):
                value = [list(item) if isinstance(item, tuple) else item for item in value]
            lists[name] = value

    fixture = {
        "world_builder_names": top_names(code / "engine" / "world_builder.py"),
        "map_generator_names": top_names(code / "engine" / "map_generator.py"),
        "strategic_methods": class_methods(code / "engine" / "strategic_map.py", "StrategicMap"),
        "lists": lists,
        "road": {
            "ROAD_SEGMENT_LENGTH": map_generator.ROAD_SEGMENT_LENGTH,
            "ROAD_WIDTH": map_generator.ROAD_WIDTH,
        },
        "map_cases": map_cases,
        "parse_squad": parse_squad,
        "parse_areas": parse_areas,
        "filtered": filtered,
        "summary_stdout": summary_stdout,
        "summary_counts": counts,
        "pointers": pointers,
        "convert": convert_snap,
        "convert_back": convert_back,
        "dynamic_areas": dynamic_areas,
        "load_world": load_world_cases,
        "assemble": assemble_cases,
        "schema_b64": base64.b64encode(schema_bytes).decode("ascii"),
        "schema_squares": schema_squares,
        "features": features,
        "civilians": civilians,
        "banks_before_save": banks_before_save,
        "ai_before_save": ai_before_save,
        "units": units,
        "after_advance": after_advance,
        "menu": menu,
        "load_call": load_call,
        "pop_b64": base64.b64encode(pop_bytes).decode("ascii"),
        "small_b64": base64.b64encode(small_bytes).decode("ascii"),
        "reloaded": reloaded_state,
        "filename_parts": filename_parts,
        "auto_resolve": auto_resolve,
        "unload_b64": base64.b64encode(unload_bytes).decode("ascii"),
        "unload_state": unload_state,
    }

    out = ROOT / "test" / "fixtures" / "chunk_5b.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w") as handle:
        json.dump(fixture, handle)
    print("wrote", out, "bytes", out.stat().st_size)


if __name__ == "__main__":
    main()
