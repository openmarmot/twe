"""Behavior parity fixtures for AIVehicle and a crew hit reaction.

Same seeds and the same stand-in world on both sides. world.py and ai_human.py
are not ported. The Node test repeats these steps.
"""

import json
import os
import random
import sys
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "code"))
os.chdir(ROOT / "code")

import engine.world_builder as world_builder
from ai.ai_human_vehicle import AIHumanVehicle
from ai.ai_projectile import AIProjectile
from engine.world_object import WorldObject


class FakeWorld(object):
    def __init__(self):
        self.time_passed_seconds = 0.05
        self.world_seconds = 10.0
        self.air_density = 1.225
        self.hit_markers = False
        self.add_queue = []
        self.remove_queue = []
        self.fires = []
        self.explosions = []
        self.friendly_fire_explosive = True
        self.friendly_fire_explosive_squad = True

    def create_fire(self, world_coords, flame_amount, flame_radius, fire_duration, smoke_duration):
        self.fires.append({
            "coords": [world_coords[0], world_coords[1]],
            "flame_amount": flame_amount,
            "flame_radius": flame_radius,
            "fire": fire_duration,
            "smoke": smoke_duration,
        })

    def create_explosion(self, world_coords, explosion_radius, shrapnel_count, originator, weapon,
                         fire_duration, smoke_duration, fragment_range=None, lethal_radius=None, edge_power=0):
        self.explosions.append({
            "coords": [world_coords[0], world_coords[1]],
            "radius": explosion_radius,
            "shrapnel": shrapnel_count,
            "fire": fire_duration,
            "smoke": smoke_duration,
        })


class Grid(object):
    def __init__(self, terrain):
        self.visible = True
        self.terrain = terrain

    def get_terrain_type(self, world_coords):
        return self.terrain


def crew_snap(vehicle):
    roles = []
    for role in vehicle.ai.vehicle_crew:
        turret = None
        if role.turret is not None:
            turret = role.turret.name
        roles.append({
            "role_name": role.role_name,
            "is_driver": role.is_driver,
            "is_gunner": role.is_gunner,
            "is_assistant_gunner": role.is_assistant_gunner,
            "is_commander": role.is_commander,
            "is_passenger": role.is_passenger,
            "is_radio_operator": role.is_radio_operator,
            "seat_visible": role.seat_visible,
            "seat_rotation": role.seat_rotation,
            "seat_offset": [role.seat_offset[0], role.seat_offset[1]],
            "turret": turret,
            "occupied": role.role_occupied,
        })
    return roles


def engine_snap(vehicle):
    rows = []
    for engine in vehicle.ai.engines:
        rows.append({
            "on": engine.ai.engine_on,
            "damaged": engine.ai.damaged,
            "fuel_consumed": engine.ai.fuel_consumed,
            "ai_throttle": engine.ai.throttle_control,
            "wo_throttle": getattr(engine, "throttle_control", None),
        })
    return rows


def wheel_snap(vehicle):
    out = {}
    for name in (
        "front_left_wheels",
        "front_right_wheels",
        "rear_left_wheels",
        "rear_right_wheels",
    ):
        out[name] = [
            {"damaged": wheel.ai.damaged, "destroyed": wheel.ai.destroyed}
            for wheel in getattr(vehicle.ai, name)
        ]
    return out


def hit_snap(hit):
    return {
        "penetrated": hit.penetrated,
        "hit_side": hit.hit_side,
        "hit_compartment": hit.hit_compartment,
        "result": hit.result,
        "penetration_value": hit.penetration_value,
        "armor_value": hit.armor_value,
        "projectile_name": hit.projectile_name,
        "distance": hit.distance,
    }


def physics_snap(vehicle):
    ai = vehicle.ai
    current, maximum = ai.read_fuel_gauge()
    return {
        "speed": ai.current_speed,
        "acceleration": ai.acceleration,
        "throttle": ai.throttle,
        "brake": ai.brake_power,
        "steer": ai.wheel_steering,
        "rotation": vehicle.rotation_angle,
        "coords": [vehicle.world_coords[0], vehicle.world_coords[1]],
        "heading": [vehicle.heading[0], vehicle.heading[1]],
        "altitude": vehicle.altitude,
        "engines_on": ai.engines_on,
        "electrical": ai.electrical_system_functioning,
        "disabled": ai.vehicle_disabled,
        "on_fire": ai.on_fire,
        "fuel_leak": ai.fuel_leak,
        "max_dynamic_speed": ai.max_dynamic_speed,
        "rolling": ai.rolling_resistance_coeff,
        "fuel": [current, maximum],
        "engines": engine_snap(vehicle),
        "human_coords": [vehicle.ai.vehicle_crew[0].human.world_coords[0], vehicle.ai.vehicle_crew[0].human.world_coords[1]],
        "human_rotation": vehicle.ai.vehicle_crew[0].human.rotation_angle,
        "queue": len(vehicle.world.add_queue),
        "removed": len(vehicle.world.remove_queue),
        "fires": len(vehicle.world.fires),
        "explosions": len(vehicle.world.explosions),
    }


def make_projectile(world, vehicle):
    projectile = WorldObject(world, ["projectile"], AIProjectile)
    projectile.name = "shot"
    projectile.is_projectile = True
    # point-blank 88mm. the 76mm solid shot in the rack does not defeat the wheel plate.
    projectile.ai.projectile_type = "PzGr39_88_L71"
    projectile.ai.speed = 400
    projectile.heading = [1, 0]
    projectile.rotation_angle = 90
    projectile.world_coords = [vehicle.world_coords[0] + 4, vehicle.world_coords[1]]
    projectile.ai.starting_coords = [vehicle.world_coords[0], vehicle.world_coords[1]]
    projectile.ai.shooter = None
    projectile.ai.weapon = None
    return projectile


def vehicle_case():
    random.seed(44041)
    world = FakeWorld()
    grid = Grid(0)
    vehicle = world_builder.spawn_object(world, [100, 200], "soviet_t34_76_model_1943", False)
    vehicle.grid_square = grid
    human = SimpleNamespace(
        name="driver",
        altitude=0,
        world_coords=[0, 0],
        rotation_angle=0,
        reset_image=False,
        events=[],
    )
    human.ai = SimpleNamespace(
        handle_event=lambda event, data, human=human: human.events.append(event),
    )
    driver = vehicle.ai.vehicle_crew[0]
    before = {
        "full": vehicle.ai.check_if_vehicle_is_full(),
        "occupied": vehicle.ai.check_if_vehicle_is_occupied(),
        "human_in": vehicle.ai.check_if_human_in_vehicle(human),
        "crew": crew_snap(vehicle),
    }
    driver.role_occupied = True
    driver.human = human
    after_board = {
        "full": vehicle.ai.check_if_vehicle_is_full(),
        "occupied": vehicle.ai.check_if_vehicle_is_occupied(),
        "human_in": vehicle.ai.check_if_human_in_vehicle(human),
        "other_human": vehicle.ai.check_if_human_in_vehicle(SimpleNamespace(name="other")),
    }
    # one tick so the battery makes the electrical system live
    vehicle.ai.update()
    electrical_before_start = vehicle.ai.electrical_system_functioning
    vehicle.ai.handle_start_engines()
    started = {
        "electrical_before_start": electrical_before_start,
        "engines_on": vehicle.ai.engines_on,
        "engines": engine_snap(vehicle),
        "fuel": list(vehicle.ai.read_fuel_gauge()),
    }
    vehicle.ai.throttle = 1
    vehicle.ai.wheel_steering = 1
    ticks = []
    for _ in range(4):
        world.world_seconds += world.time_passed_seconds
        vehicle.ai.update()
        ticks.append(physics_snap(vehicle))
    vehicle.ai.handle_steer_left()
    vehicle.ai.handle_throttle_up()
    controls = {
        "steer": vehicle.ai.wheel_steering,
        "throttle": vehicle.ai.throttle,
    }
    wheel_shot = make_projectile(world, vehicle)
    vehicle.ai.projectile_hit_wheel(wheel_shot, "left", 12)
    wheel_hit = {
        "wheels": wheel_snap(vehicle),
        "disabled": vehicle.ai.vehicle_disabled,
        "hits": [hit_snap(hit) for hit in vehicle.ai.collision_log],
        "events": list(human.events),
        "removed": len(world.remove_queue),
    }
    body_shot = make_projectile(world, vehicle)
    vehicle.ai.projectile_hit_vehicle_body(body_shot, "rear", 8)
    body_hit = {
        "disabled": vehicle.ai.vehicle_disabled,
        "on_fire": vehicle.ai.on_fire,
        "fuel_leak": vehicle.ai.fuel_leak,
        "hits": [hit_snap(hit) for hit in vehicle.ai.collision_log],
        "events": list(human.events),
        "engines": engine_snap(vehicle),
    }
    vehicle.ai.handle_stop_engines()
    world.world_seconds += world.time_passed_seconds
    vehicle.ai.update()
    after_stop = {
        "engines_on": vehicle.ai.engines_on,
        "engine_flags": [engine.ai.engine_on for engine in vehicle.ai.engines],
        "electrical": vehicle.ai.electrical_system_functioning,
        "ai_throttle": vehicle.ai.engines[0].ai.throttle_control,
        "wo_throttle": getattr(vehicle.ai.engines[0], "throttle_control", None),
    }
    grid.terrain = 2
    vehicle.ai.update_max_dynamic_speed()
    terrain = {
        "rolling": vehicle.ai.rolling_resistance_coeff,
        "max_dynamic_speed": vehicle.ai.max_dynamic_speed,
    }
    return {
        "before": before,
        "after_board": after_board,
        "started": started,
        "ticks": ticks,
        "controls": controls,
        "wheel_hit": wheel_hit,
        "body_hit": body_hit,
        "after_stop": after_stop,
        "terrain": terrain,
    }


def hit_reaction():
    random.seed(44042)
    world = FakeWorld()
    vehicle = world_builder.spawn_object(world, [0, 0], "red_bicycle", False)

    def make_human(name):
        human = SimpleNamespace(name=name, is_player=False, world=world)
        human.ai = SimpleNamespace(
            memory={},
            morale=80,
            journal=[],
            speech=[],
            exited=False,
            squad=SimpleNamespace(squad_leader=human, members=[]),
            is_civilian=False,
            is_field_commander=False,
            human_targets=[],
            vehicle_targets=[],
        )
        human.ai.morale_check = lambda human=human: False
        human.ai.add_journal_entry = lambda text, human=human: human.ai.journal.append(text)
        human.ai.speak = lambda text, human=human: human.ai.speech.append(text)
        human.ai.switch_task_exit_vehicle = lambda human=human: setattr(human.ai, "exited", True)
        human.ai.switch_task_think = lambda human=human: human.ai.journal.append("think")
        human.ai.in_vehicle = lambda: True
        return human

    driver = make_human("driver")
    passenger = make_human("passenger")
    driver_role = vehicle.ai.vehicle_crew[0]
    driver_role.role_occupied = True
    driver_role.human = driver
    passenger_role = vehicle.ai.vehicle_crew[0]
    # bicycle has one seat. Use that seat for the driver and hang a second
    # role on the vehicle so the bail-out loop has someone to notify.
    extra = type(driver_role)("passenger", vehicle)
    extra.is_passenger = True
    extra.role_occupied = True
    extra.human = passenger
    vehicle.ai.vehicle_crew.append(extra)
    driver.ai.memory["task_vehicle_crew"] = {
        "vehicle_role": driver_role,
        "vehicle_hits": [],
        "target": None,
        "current_action": None,
        "last_think_time": 0,
        "think_interval": 1,
        "vehicle_order": None,
    }
    crew_ai = AIHumanVehicle(driver)

    class Hit(object):
        def __init__(self, compartment, penetrated):
            self.hit_compartment = compartment
            self.penetrated = penetrated
            self.projectile_shooter = None

    driver.ai.memory["task_vehicle_crew"]["vehicle_hits"] = [Hit("Wheel", True), Hit("Wheel", False)]
    crew_ai.think_vehicle_hit()
    wheel = {
        "morale": driver.ai.morale,
        "journal": list(driver.ai.journal),
        "speech": list(driver.ai.speech),
        "exited": driver.ai.exited,
        "hits_left": len(driver.ai.memory["task_vehicle_crew"]["vehicle_hits"]),
    }
    driver.ai.morale = 80
    driver.ai.journal = []
    driver.ai.speech = []
    driver.ai.exited = False
    passenger.ai.journal = []
    passenger.ai.speech = []
    passenger.ai.exited = False
    random.seed(44043)
    driver.ai.memory["task_vehicle_crew"]["vehicle_hits"] = [Hit("Vehicle Body", True)]
    crew_ai.think_vehicle_hit()
    hull = {
        "morale": driver.ai.morale,
        "journal": list(driver.ai.journal),
        "speech": list(driver.ai.speech),
        "exited": driver.ai.exited,
        "passenger_speech": list(passenger.ai.speech),
        "passenger_journal": list(passenger.ai.journal),
        "passenger_exited": passenger.ai.exited,
    }
    # role no longer matches the human, so the task clears
    driver_role.human = passenger
    driver.ai.switched_think = False
    driver.ai.switch_task_think = lambda human=driver: setattr(human.ai, "switched_think", True)
    crew_ai.update_task_vehicle_crew()
    cleared = {
        "has_task": "task_vehicle_crew" in driver.ai.memory,
        "switched_think": driver.ai.switched_think,
        "role_occupied": driver_role.role_occupied,
        "role_human_cleared": driver_role.human is None,
    }
    return {"wheel": wheel, "hull": hull, "cleared": cleared, "passenger_role_unused": passenger_role.role_name}


def main():
    payload = {
        "vehicle": vehicle_case(),
        "crew_hit": hit_reaction(),
    }
    dest = ROOT / "test" / "fixtures" / "chunk_4a_behavior.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps(payload), encoding="utf-8")
    print("wrote", dest, "bytes", dest.stat().st_size)


if __name__ == "__main__":
    main()
