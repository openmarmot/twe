"""Expected results for the chunk 3B port.

Runs the Python sources and writes test/fixtures/chunk3b.json. The Node
test rebuilds the same objects and compares. Random cases share a seed.
"""

import json
import os
import random
import shutil
import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

import engine.log as log
import engine.math_2d as math_2d
import engine.penetration_calculator as penetration
from ai.ai_animated_sprite import AIAnimatedSprite
from ai.ai_bank import AIBank
from ai.ai_building import AIBuilding
from ai.ai_dani import AIDani
from ai.ai_engine import AIEngine
from ai.ai_hit_marker import AIHitMarker
from ai.ai_human_command import AIHumanCommand
from ai.ai_human_radio_operator import AIHumanRadioOperator
from ai.ai_human_vehicle_driver import AIHumanVehicleDriver
from ai.ai_human_vehicle_gunner import AIHumanVehicleGunner
from ai.ai_map_pointer import AIMapPointer
from ai.ai_radio import AIRadio
from ai.ai_rotor import AIRotor
from ai.ai_squad import AISquad
from engine.map_square import MapSquare
from engine.world_area import WorldArea
from engine.world_grid_manager import WorldGridManager
from engine.world_grid_square import WorldGridSquare

OUT = ROOT / "test" / "fixtures" / "chunk3b.json"


def norm(value):
    if value is None or isinstance(value, (bool, str, int, float)):
        return value
    if isinstance(value, (list, tuple)):
        return [norm(item) for item in value]
    raise TypeError(type(value))


def wo(name, coords, **flags):
    obj = SimpleNamespace(
        name=name,
        world_coords=list(coords),
        world_builder_identity=flags.get("ident", name),
        no_update=flags.get("no_update", False),
        is_human=flags.get("human", False),
        is_building=flags.get("building", False),
        is_vehicle=flags.get("vehicle", False),
        is_gun_magazine=False,
        is_gun=False,
        is_container=flags.get("container", False),
        is_radio=False,
        is_furniture=False,
        grid_square=None,
    )
    return obj


def main():
    data = {}

    # armor slope formula, including the vertical and near-flat cases
    pairs = [[20, 0], [20, 60], [80, 45], [100, 30], [40, 80]]
    thickness = []
    for armor, slope in pairs:
        import math
        raw = armor / math.cos(math.radians(slope))
        thickness.append(round(raw, 2))
    data["armor"] = {"pairs": pairs, "rounded": thickness}

    # map control
    square = MapSquare("east", [0, 0])
    square.map_objects = [
        SimpleNamespace(world_builder_identity="german_soldier"),
        SimpleNamespace(world_builder_identity="german_pak"),
        SimpleNamespace(world_builder_identity="civilian_man"),
    ]
    square.update_map_control()
    german = {
        "control": square.map_control,
        "image": square.image_index,
        "reset": square.reset_image,
        "counts": [square.german_count, square.soviet_count, square.american_count, square.civilian_count],
    }
    square.map_objects.append(SimpleNamespace(world_builder_identity="soviet_soldier"))
    square.update_map_control()
    contested = {"control": square.map_control, "image": square.image_index}
    empty = MapSquare("empty", [0, 0])
    empty.map_control = "contested"
    empty.update_map_control()
    cleared = {"control": empty.map_control, "image": empty.image_index, "reset": empty.reset_image}
    american = MapSquare("west", [0, 0])
    american.reset_image = False
    american.map_objects = [SimpleNamespace(world_builder_identity="american_soldier")]
    thrown = None
    try:
        american.update_map_control()
    except TypeError as exc:
        thrown = str(exc)
    data["map_square"] = {
        "german": german,
        "contested": contested,
        "cleared": cleared,
        "american_control": american.map_control,
        "american_image": american.image_index,
        "american_reset": american.reset_image,
        "american_error": thrown,
    }

    home = MapSquare("home", [0, 0])
    home.map_control = "german"
    home.north = SimpleNamespace(map_control="soviet")
    home.south = SimpleNamespace(map_control="neutral")
    home.west = SimpleNamespace(map_control="german")
    home.east = SimpleNamespace(map_control="contested")
    home.update_hostile_count()
    data["hostile"] = home.hostile_count

    features = MapSquare("feat", [0, 0])
    features.map_objects = [
        SimpleNamespace(world_builder_identity="world_area_town"),
        SimpleNamespace(world_builder_identity="world_area_airport"),
        SimpleNamespace(world_builder_identity="german_soldier"),
    ]
    features.update_map_features()
    data["features"] = {
        "town": features.town,
        "airport": features.airport,
        "rail_yard": features.rail_yard,
    }
    unknown = MapSquare("bad", [0, 0])
    log.data_log.clear()
    unknown.map_objects = [SimpleNamespace(world_builder_identity="world_area_dock")]
    unknown.update_map_features()
    data["feature_error"] = log.data_log[-1]["data"]

    # grid index, including negatives where // and int() disagree with truncation
    manager = WorldGridManager(1000)
    coords = [
        [0, 0], [999.9, 0], [1000, 1000], [-0.1, 0], [-1, -1],
        [-1000, -1000], [-1001, 500], [2500.5, -0.01],
    ]
    indexed = []
    for coord in coords:
        square = manager.get_grid_square_for_world_coords(coord)
        indexed.append([square.i, square.j, square.top_left[0], square.top_left[1]])
    near = manager.get_grid_squares_near_world_coords([-100, 100], 1500)
    data["grid"] = {
        "coords": coords,
        "indexed": indexed,
        "near": [[s.i, s.j] for s in near],
        "square_count": len(manager.index_map),
    }

    grid = WorldGridSquare(0, 0, (0, 0), (1000, 1000), 1000)
    human = wo("hans", [10, 10], human=True)
    truck = wo("truck", [20, 20], vehicle=True, no_update=True)
    shed = wo("shed", [30, 30], building=True)
    crate = wo("crate", [40, 40], container=True)
    for obj in (human, truck, shed, crate):
        grid.add_wo_object(obj)
    data["square_lists"] = {
        "all": len(grid.wo_objects),
        "update": len(grid.wo_objects_update),
        "human": len(grid.wo_objects_human),
        "vehicle": len(grid.wo_objects_vehicle),
        "building": len(grid.wo_objects_building),
        "container": len(grid.wo_objects_container),
        "collision": len(grid.wo_objects_projectile_collision),
    }
    grid.remove_wo_object(human)
    data["square_after_remove"] = {
        "all": len(grid.wo_objects),
        "human": len(grid.wo_objects_human),
        "collision": len(grid.wo_objects_projectile_collision),
    }

    terrain = WorldGridSquare(0, 0, (0, 0), (1000, 1000), 1000)
    for ident, coord in (
        ("terrain_green", [500, 500]),
        ("pinus_sylvestris", [500, 500]),
        ("road_300", [500, 500]),
        ("terrain_green", [100, 100]),
    ):
        terrain.add_wo_object(wo(ident, coord, ident=ident, no_update=True))
    terrain.compute_terrain_values()
    samples = [[500, 500], [560, 500], [620, 500], [700, 500], [100, 100], [10, 10], [-5, 10], [500, 0]]
    data["terrain"] = {
        "samples": samples,
        "types": [terrain.get_terrain_type(sample) for sample in samples],
    }

    # moving an object across a square boundary
    world_grid = WorldGridManager(1000)
    mover = wo("mover", [10, 10], human=True)
    world_grid.update_wo_object_square(mover)
    first = [mover.grid_square.i, mover.grid_square.j]
    mover.world_coords = [1500, -50]
    world_grid.update_wo_object_square(mover)
    second = [mover.grid_square.i, mover.grid_square.j]
    names = [obj.name for obj in world_grid.get_all_objects()]
    updating = [obj.name for obj in world_grid.get_all_wo_update()]
    world_grid.remove_object_from_world_grid(mover)
    data["move_square"] = {
        "first": first,
        "second": second,
        "names": names,
        "updating": updating,
        "removed": mover.grid_square is None,
        "left": len(world_grid.get_all_objects()),
    }

    # animated sprite
    stopped = []
    owner = SimpleNamespace(
        world=SimpleNamespace(fps=60, minimum_fps=20, time_passed_seconds=1),
        grid_square=SimpleNamespace(visible=True),
        minimum_visible_scale=0.005,
        rotation_angle=0,
        heading=[0, 1],
        world_coords=[0, 0],
        reset_image=False,
        wo_stop=lambda: stopped.append(1),
    )
    sprite = AIAnimatedSprite(owner)
    sprite.rotation_speed = 90
    sprite.speed = 10
    frames = []
    for _ in range(6):
        sprite.update()
        frames.append({
            "alive": sprite.alive,
            "alive_time": sprite.alive_time,
            "angle": owner.rotation_angle,
            "coords": list(owner.world_coords),
            "stopped": len(stopped),
        })
    data["sprite"] = frames

    engine = AIEngine(SimpleNamespace(world=SimpleNamespace(time_passed_seconds=2)))
    engine.engine_on = True
    engine.throttle_control = 0.5
    engine.fuel_reservoir = 0.004
    engine.update()
    burned = engine.fuel_consumed
    still_on = engine.engine_on
    engine.update()
    data["engine"] = {
        "after_one": [burned, still_on],
        "after_two": [engine.fuel_consumed, engine.engine_on],
    }

    bank = AIBank()
    number = bank.create_account()
    missing = bank.withdrawl(99, "reichsmark", 1)
    bank.currencies_accepted = ["reichsmark"]
    deposit_error = None
    try:
        bank.deposit(number, "reichsmark", 5)
    except AttributeError as exc:
        deposit_error = type(exc).__name__
    bank.currencies = {}
    accepted = bank.deposit(number, "reichsmark", 5)
    # a new currency replaces the account dict instead of adding a key
    bank.currencies_accepted.append("usd")
    wiped = bank.deposit(number, "usd", 3)
    data["bank"] = {
        "number": number,
        "missing": missing,
        "deposit_error": deposit_error,
        "accepted": accepted,
        "account_after_second_currency": bank.accounts[number],
        "holdings": bank.currencies,
        "wiped": wiped,
    }

    # building interior switch. interval is random but time_since starts at 6.
    random.seed(2)
    building_owner = SimpleNamespace(
        world=SimpleNamespace(
            time_passed_seconds=0.1,
            player=SimpleNamespace(world_coords=[0, 0]),
        ),
        world_coords=[100, 0],
        image_index=0,
        reset_image=False,
        render_level=6,
    )
    building = AIBuilding(building_owner)
    building.update()
    near_image = building_owner.image_index
    building_owner.world_coords = [1000, 0]
    building.time_since_vis_update = 10
    building.update()
    data["building"] = {"near": near_image, "far": building_owner.image_index, "level": building_owner.render_level}

    # dani, same seed on both sides
    random.seed(7)
    cat_owner = SimpleNamespace(
        world=SimpleNamespace(
            world_seconds=100,
            time_passed_seconds=0.5,
            player=SimpleNamespace(world_coords=[0, 0]),
            text_queue=[],
        ),
        world_coords=[0, 0],
        grid_square=SimpleNamespace(wo_objects=[]),
        rotation_angle=0,
        reset_image=False,
    )
    cat = AIDani(cat_owner)
    cat.update()
    data["dani"] = {
        "task": cat.memory["current_task"],
        "speed": cat.speed,
        "coords": list(cat_owner.world_coords),
        "angle": cat_owner.rotation_angle,
        "text": list(cat_owner.world.text_queue),
        "last_speak": cat.last_speak,
    }

    hit_owner = SimpleNamespace(
        world=SimpleNamespace(world_seconds=10),
        image_index=0,
        reset_image=False,
        rotation_angle=0,
        world_coords=[0, 0],
        wo_stop=lambda: None,
    )
    marker = AIHitMarker(hit_owner)
    target = SimpleNamespace(rotation_angle=90, world_coords=[10, 20])
    hit = SimpleNamespace(penetrated=True, rotation_offset=15, position_offset=[2, -1])
    marker.setup(target, hit)
    setup_coords = list(hit_owner.world_coords)
    setup_angle = hit_owner.rotation_angle
    target.world_coords = [30, 40]
    target.rotation_angle = 10
    marker.update()
    data["hit_marker"] = {
        "setup": [setup_coords, setup_angle, marker.self_remove, hit_owner.image_index],
        "moved": [list(hit_owner.world_coords), hit_owner.rotation_angle, list(marker.last_position)],
    }

    battery_updates = []
    radio_owner = SimpleNamespace(
        in_world=True,
        world_coords=[0, 0],
        world=SimpleNamespace(
            time_passed_seconds=3600,
            player=SimpleNamespace(world_coords=[0, 0]),
            text_queue=[],
        ),
    )
    radio = AIRadio(radio_owner)
    radio.turn_power_on()
    radio.battery = SimpleNamespace(
        ai=SimpleNamespace(
            discharge=lambda amount: battery_updates.append(("discharge", amount)),
            state_of_charge=0.2,
        ),
        update=lambda: battery_updates.append("update"),
    )
    radio.update()
    data["radio"] = {
        "power_on": radio.power_on,
        "queue": list(radio.receive_queue),
        "battery_events": battery_updates,
    }

    rotor_owner = SimpleNamespace(
        world=SimpleNamespace(time_passed_seconds=0.5),
        reset_image=False,
        rotation_angle=0,
        world_coords=[0, 0],
        name="rotor",
    )
    rotor = AIRotor(rotor_owner)
    rotor.engine = SimpleNamespace(ai=SimpleNamespace(engine_on=True))
    rotor.vehicle = SimpleNamespace(world_coords=[8, 9], rotation_angle=15)
    rotor.position_offset = [1, -2]
    random.seed(1)
    rotor.event_collision(None)
    health = rotor.health
    rotor.update()
    data["rotor"] = {
        "health": health,
        "speed": rotor.current_rotation_speed,
        "rotation": rotor.rotor_rotation,
        "change": rotor.rotation_change,
        "angle": rotor_owner.rotation_angle,
        "coords": list(rotor_owner.world_coords),
    }

    squad = AISquad(None)
    leader = SimpleNamespace(
        name="Otto",
        is_human=True,
        is_vehicle=False,
        ai=SimpleNamespace(
            is_field_commander=True,
            squad=None,
            memory={
                "task_squad_leader": {
                    "orders": [SimpleNamespace(order_text="defend the crossroads")],
                },
            },
        ),
    )
    rifle = SimpleNamespace(name="rifle", is_human=False, is_vehicle=False)
    squad.add_to_squad(leader)
    log.data_log.clear()
    squad.add_to_squad(rifle)
    squad.squad_leader = leader
    data["squad"] = {
        "members": [m.name for m in squad.members],
        "leader_squad_is_self": leader.ai.squad is squad,
        "commander": squad.field_commander().name,
        "text": squad.command_order_text(),
        "rifle_error": log.data_log[-1]["data"],
    }

    radio_set = SimpleNamespace(is_radio=True, ai=SimpleNamespace(radio=None))
    vehicle = SimpleNamespace(ai=SimpleNamespace(radio=radio_set))
    operator_owner = SimpleNamespace(
        ai=SimpleNamespace(
            in_vehicle=lambda: True,
            memory={"task_vehicle_crew": {"vehicle_role": SimpleNamespace(vehicle=vehicle)}},
            large_pickup=None,
            squad=SimpleNamespace(faction_tactical=SimpleNamespace(radio_frequency=4)),
        ),
    )
    operator = AIHumanRadioOperator(operator_owner)
    got = operator.get_radio()
    data["operator_vehicle_radio"] = got is radio_set

    pointer_owner = SimpleNamespace(
        world=SimpleNamespace(player=SimpleNamespace(world_coords=[0, 0])),
        rotation_angle=0,
        heading=[0, 0],
        world_coords=[0, 0],
        reset_image=False,
    )
    pointer = AIMapPointer(pointer_owner)
    pointer.target_coords = [30, 40]
    pointer.update()
    data["pointer"] = {
        "angle": pointer_owner.rotation_angle,
        "heading": list(pointer_owner.heading),
        "coords": list(pointer_owner.world_coords),
    }

    area = WorldArea(None)
    area.world_coords = [0, 0]
    area.size = 100
    area.locations = [[1, 2], [3, 4], [5, 6]]
    random.seed(4)
    picks = [area.get_location() for _ in range(4)]
    # mutate the pool entry to show the returned list was copied
    if area.used_locations:
        area.used_locations[0][0] = 999
    data["area_locations"] = {
        "picks": picks,
        "left": area.locations,
        "used": area.used_locations,
    }
    humans = []
    for faction, coord in (("german", [10, 0]), ("german", [20, 0]), ("soviet", [0, 10]), ("civilian", [500, 500])):
        humans.append(SimpleNamespace(
            world_coords=list(coord),
            ai=SimpleNamespace(squad=SimpleNamespace(faction_tactical=SimpleNamespace(faction=faction))),
        ))
    area.world = SimpleNamespace(
        time_passed_seconds=1,
        grid_manager=SimpleNamespace(
            get_objects_from_grid_squares_near_world_coords=lambda *args: humans,
        ),
    )
    area.update_control()
    data["area_control"] = {
        "faction": area.faction,
        "contested": area.is_contested,
        "counts": [area.german_count, area.soviet_count, area.american_count, area.civilian_count],
    }

    cmd_owner = SimpleNamespace(
        ai=SimpleNamespace(squad=SimpleNamespace(faction="german", faction_tactical=SimpleNamespace(
            get_area_friendly_count=lambda area: 2,
            get_area_enemy_count=lambda area: 0,
        ))),
        world=SimpleNamespace(world_seconds=1000),
    )
    cmd = AIHumanCommand(cmd_owner)
    readings = [
        cmd.reading_is_bad(5, 10, None),
        cmd.reading_is_bad(0, 10, None),
        cmd.reading_is_bad(5, 6, 8),
        cmd.reading_is_bad(5, 6, 4),
    ]
    desired = cmd.desired_objective_squads(SimpleNamespace(), [1, 2, 3, 4])
    ours = cmd.area_is_ours(SimpleNamespace(faction="german", is_contested=False))
    not_ours = cmd.area_is_ours(SimpleNamespace(faction="german", is_contested=True))
    data["command"] = {
        "readings": readings,
        "desired": desired,
        "ours": [ours, not_ours],
    }

    calls = []
    veh = SimpleNamespace(
        rotation_angle=350,
        ai=SimpleNamespace(
            throttle=0,
            brake_power=0,
            handle_steer_left=lambda: calls.append("left"),
            handle_steer_right=lambda: calls.append("right"),
            handle_steer_neutral=lambda: calls.append("neutral"),
            update_heading=lambda: calls.append("heading"),
        ),
    )
    driver_owner = SimpleNamespace(ai=SimpleNamespace(memory={"task_vehicle_crew": {
        "vehicle_role": SimpleNamespace(vehicle=veh),
        "current_action": __import__("ai.ai_human_vehicle_crew_action", fromlist=["VehicleCrewAction"]).VehicleCrewAction.DRIVING,
        "calculated_distance_to_target": 400,
        "calculated_vehicle_angle": 10,
    }}))
    driver = AIHumanVehicleDriver(driver_owner)
    driver.action()
    data["driver_angle"] = {
        "throttle": veh.ai.throttle,
        "brake": veh.ai.brake_power,
        "calls": calls,
        "rotation": veh.rotation_angle,
    }
    random.seed(9)
    dest = driver.calculate_engagement_position([0, 0], [100, 0], 80, 30)
    data["engagement"] = dest

    gunner = AIHumanVehicleGunner(SimpleNamespace(world_coords=[0, 0]))
    turret = SimpleNamespace(
        ai=SimpleNamespace(vehicle=SimpleNamespace(rotation_angle=350), rotation_range=[-20, 20]),
        rotation_angle=0,
    )
    inside = gunner.check_vehicle_turret_rotation_real_angle(10, turret)
    outside = gunner.check_vehicle_turret_rotation_real_angle(40, turret)
    tungsten = None
    other = None
    for name, row in penetration.projectile_data.items():
        material = row.get("projectile_material")
        if material == "tungsten" and tungsten is None:
            tungsten = name
        if material not in (None, "tungsten") and other is None:
            other = name
    data["gunner"] = {
        "inside": inside,
        "outside": outside,
        "tungsten_name": tungsten,
        "other_name": other,
        "tungsten": gunner.is_subcaliber(tungsten),
        "other": gunner.is_subcaliber(other),
        "missing": gunner.is_subcaliber(None),
        "unknown": gunner.is_subcaliber("not_a_round"),
    }

    from engine.vehicle_diagnostics import VehicleDiagnostics
    diag = VehicleDiagnostics()
    diag.handle_keydown("esc")
    exited = diag.exit
    diag.exit = False
    diag.vehicle = SimpleNamespace(
        image_list=["hull"],
        world_coords=[5, 6],
        ai=SimpleNamespace(vehicle_crew=[
            SimpleNamespace(
                role_name="driver",
                role_occupied=True,
                human=SimpleNamespace(
                    name="Karl",
                    ai=SimpleNamespace(
                        blood_pressure=80,
                        memory={"task_vehicle_crew": {"current_action": __import__("ai.ai_human_vehicle_crew_action", fromlist=["VehicleCrewAction"]).VehicleCrewAction.DRIVING}},
                    ),
                ),
            ),
            SimpleNamespace(role_name="gunner", role_occupied=False, human=None),
        ]),
    )
    diag.load_crew_screen()
    lines = [row[0] for row in diag.text_queue]
    data["diagnostics"] = {"exited": exited, "lines": lines}

    from engine.self_debug_world import check_task_move_to_location
    issues = []
    human_dbg = SimpleNamespace(
        name="Eva",
        ai=SimpleNamespace(memory={"task_move_to_location": {
            "destination": [1],
            "moving_object": None,
        }}),
    )
    check_task_move_to_location(human_dbg, issues, SimpleNamespace())
    data["debug_move"] = issues

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data), encoding="utf-8")
    print("wrote", OUT, "keys", len(data))
    shutil.rmtree(Path(log.log_folder), ignore_errors=True)


if __name__ == "__main__":
    main()
