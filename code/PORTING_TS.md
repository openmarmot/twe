# Porting TWE to TypeScript

The Python under `code/` is the spec. Do not delete or edit those files to make the port match. A `.ts` file sits next to the `.py` file it replaces (`code/engine/math_2d.py` and `code/engine/math_2d.ts`). Later chunks should keep going down the module table at the bottom of this file.

`graphics_2d_pygame.py` stays Python until a browser renderer replaces it. Headless tests run under Node.

## Layout and names

- One `.ts` file per `.py` file, same base name, same folder.
- Keep function, class, method, and variable names identical, including `snake_case`, so the two files can be diffed. Keep the same function order.
- Loose types. `tsconfig.json` has `strict` and `noImplicitAny` off. `any` is fine when a world object is only duck-typed. Add a simple type when it is obvious (`number`, `string`, `number[]`).
- Imports use a `.js` suffix (`import * as math_2d from "./math_2d.js"`). TypeScript's `NodeNext` resolver wants the extension the compiled file will have. `tsc` writes that to `ts_build/`, not into `code/`.
- `null` stands in for `None`.

## Toolchain

From the repo root:

```bash
npm run typecheck   # tsc --noEmit
npm run build       # tsc, output in ts_build/
npm test            # regenerate Python fixtures, build, run the Node parity test
```

`package.json` and `tsconfig.json` live at the repo root. `ts_build/`, `node_modules/`, and `test/fixtures/` are gitignored. The test target is modern ES modules, Node 22.

`npm test` runs `test/generate_parity_fixtures.py`, which imports the Python functions, writes `test/fixtures/parity.json`, then checks the TypeScript against that file. Add a case there when you port a pure function. Seed `random` before any case that draws numbers, and give both sides the same seed. Random functions that are not bit-identical (only `gauss`, which depends on libm `sin`/`cos`) are compared with a float tolerance of `1e-6`. Everything else in this chunk matches exactly, including `randint`, `shuffle`, `sample`, and `choices`.

## Shared Python stand-ins

These live in `code/ts_compat/` and are not a translation of a `.py` file.

| Module | Python it stands in for |
|---|---|
| `random.ts` | `random`. CPython 3.12 Mersenne Twister. `seed` of an int, bool, `str`, or `bytes` matches `random.Random`. `seed(null)` uses OS entropy and will not match. A non-integer float seed throws: CPython hashes those, and that hash is not implemented. |
| `math.ts` | `math.sqrt`, `sin`, `cos`, `floor`, `ceil`, `atan2`, `radians`, `degrees`, `log`, `pi`, `tau`. |
| `copy.ts` | `copy.copy` and `copy.deepcopy` for lists, plain objects, and class instances. Cycles are kept. |
| `python_semantics.ts` | `py_round`, `py_round_int`, `py_mod`, `py_floordiv`, `py_int`, `py_try_int`, `py_bool`, `dict_get`, `dict_has`, `py_range`. |

`random.ts` covers `random`, `randint` (inclusive), `randrange`, `choice`, `choices`, `uniform`, `shuffle`, `sample` (including a `PyRange`), `getrandbits`, and `gauss`. Module-level functions share one generator, same as `import random`.

## Python behavior that JavaScript does not share

Use the helpers. The operators are not interchangeable.

- `//` floors toward negative infinity. `(-5) // 2` is `-3`. Use `py_floordiv`. `Math.floor(a / b)` matches for the values this game uses.
- `%` takes the sign of the divisor. `(-5) % 3` is `1`, and `(-1) % 360` is `359`. JavaScript's `%` keeps the sign of the dividend. Use `py_mod`. `get_normalized_angle` depends on this.
- `round(x, ndigits)` is half-to-even on the decimal value of the float, not `Math.round`. `round(2.675, 2)` is `2.67` because `2.675` is not that decimal in binary. `round(x)` with ndigits omitted is a different CPython path (binary half-even) and is `py_round_int`. `round(1.5)` is `2`, `round(2.5)` is `2`.
- `int(x)` truncates toward zero. `int(-1.9)` is `-1`. `int(True)` is `1`. `py_try_int` is the `try/except (TypeError, ValueError)` used by the battlegroup code.
- Empty containers are false. `if wo.bounding_circles:` is false for `None` and for `[]`. In JavaScript an empty array is true. `py_bool` treats `null`, `undefined`, `false`, `0`, `""`, empty arrays, and empty plain objects as false. Class instances stay true even with no fields, matching Python. Do not run `py_bool` on a value and also assume every plain object is a dict: a `{}` used as a dict is empty-false, which is what we want for `if cat_dict:`.
- `dict.get` returns a stored `None`. It does not fall through to the default. `dict_has` is `key in mapping`. It treats `null` as missing. This code does not use `None` as a key.
- Dict order is insertion order. Build object literals in the same order as the Python dict. String keys keep that order in JS. Integer keys on a plain object are enumerated in numeric order. `soviet_advantage_percent` only has `1944` and `1945`, so that matches. A dict whose int keys were inserted out of order would not.
- `in` on a list of world objects is identity. Use `indexOf` / `===`, not a deep compare.
- Division by zero on a float is `Infinity` in JS and `ZeroDivisionError` in Python. `get_normalized([0, 0])` catches that and returns `[0, 0]`. `AIOptic.get_dispersion_multiplier` does not, and throws when magnification and quality are still 0 at 500 m or more (issue #244).

## Import cycle

`world_builder` imports the AI classes. Those classes import `world_builder` back. At the end of import, `world_builder` loads every module under `engine/object_defs/`, and many of those import `world_builder` again. That is one cycle of about 339 modules.

ES module bindings are live. A cycle loads if neither side reads the other's exports while that module is still evaluating. This code already works that way: `spawn_object` is called from methods and from `create()`, not from the top of the file. The one thing that does run at import is `@register_object`, and that only writes `object_registry`. It does not touch `world_builder`.

So the TypeScript port keeps the same static `import` lines. Do not call across the cycle at module scope. Object definitions are static imports (they have to be, so registration still happens at load, synchronously, the way `importlib` does). They are listed from `world_builder.ts`. The list grows as definitions are ported. There is no filesystem walk and no `await import()`.

`engine/world_builder.ts` in this chunk is partial on purpose. It has `spawn_object` (the registry dispatch the Python function uses now) and the imports for `AICoffeeGrinder`, `coffee_grinder`, and `ground_coffee`. Importing that module is the load-time check: the cycle finishes, and both object definitions are in `OBJECT_REGISTRY`. The rest of `world_builder.py` is not in the file yet.

## SQLite

`data/data.sqlite` holds four static tables: `names`, `projectile_data`, `squad_data`, `scenario_data`. The game reads them. It does not update them. `strategic_map` writes a separate save file. That save path is not this layer.

`test/export_game_data.py` reads the database and writes `code/data/game_data.ts`. `code/data/sqlite_data.ts` is the query side (`select_names`, `select_projectile_rows`, and the squad and scenario rows). `npm test` and `npm run bench` regenerate the module first. Node imports it. A browser bundle can import the same module later. There is no native addon and no WASM.

`name_gen` and `penetration_calculator` call that layer instead of `sqlite3`, including the import-time `load_data()` / `load_projectile_data()`.

## Benchmark

`npm run bench` times the same calls in CPython and in the compiled TypeScript. Each function gets 2000 untimed warm-up calls, then the same iteration count on both sides (200000 for the cheap math, 50000 for collision and `calculate_penetration`). `calculate_penetration` is seeded so both sides take the same random branches. Speedup is Python seconds divided by TypeScript seconds. One run on this machine:

| function | iters | python_s | ts_s | speedup |
|---|---:|---:|---:|---:|
| get_distance | 200000 | 0.0348 | 0.0038 | 9.26x |
| get_rotation | 200000 | 0.0948 | 0.0090 | 10.55x |
| get_normalized_angle | 200000 | 0.0545 | 0.0019 | 28.27x |
| get_vector_rotation | 200000 | 0.0459 | 0.0025 | 18.26x |
| get_heading_from_rotation | 200000 | 0.0284 | 0.0274 | 1.03x |
| get_heading_vector | 200000 | 0.0641 | 0.0027 | 24.19x |
| moveAlongVector | 200000 | 0.1378 | 0.0054 | 25.60x |
| moveTowardsTarget | 200000 | 0.2243 | 0.0100 | 22.38x |
| segment_intersects_circle | 200000 | 0.0784 | 0.0027 | 29.25x |
| calculate_hit_side | 200000 | 0.2675 | 0.0295 | 9.07x |
| checkCollisionCircleOneResult | 50000 | 0.0287 | 0.0031 | 9.36x |
| plate_throws_fragments | 200000 | 0.0173 | 0.0011 | 15.37x |
| overmatch_ratio | 200000 | 0.0129 | 0.0011 | 11.61x |
| calculate_penetration | 50000 | 0.1100 | 0.0186 | 5.93x |

`py_round` stays on doubles unless the scaled value is within `1e-6` of a halfway tie, or the magnitude or digit count is outside the fast range. Those cases use the exact BigInt rounder. A million random values were checked against that exact path, and the near-tie samples (`2.675`, `1.005`, `2.5`, `-2.5`, and others) were checked against CPython. `py_round_int`, `py_mod`, `py_floordiv`, and `py_int` were already a few arithmetic operations and were left as they are.

## What this chunk ported

Pure logic and the small data types under it. `npm test` runs the Python and the TypeScript on the same inputs.

Ported in full:

- `engine/math_2d.py`
- `engine/battlegroup_generator.py`
- `engine/global_finance.py`, `object_registry.py`, `tactical_order.py`, `vehicle_order.py`, `vehicle_role.py`, `fire_mission.py`, `map_object.py`, `hit_data.py`, `log.py`, `world_radio.py`, `world_object.py`, `name_gen.py`, `penetration_calculator.py`
- `code/ai/ai_human_vehicle_crew_action.py` (`VehicleCrewAction`)
- `code/ai/ai_battery.py`, `ai_optic.py`, `ai_none.py`, `ai_consumable.py`, `ai_medical.py`, `ai_wearable.py`, `ai_magazine.py`, `ai_wheel.py`, `ai_container.py`, `ai_coffee_grinder.py`
- `engine/object_defs/components/coffee_grinder.py`, `engine/object_defs/terrain/ground_coffee.py`

Partial:

- `engine/world_builder.py`. Only `spawn_object` and the coffee-grinder imports. Marked in the table. Do not treat the file as the rest of the Python module.

Skipped on purpose:

- `sqlite3` readers that are not ported yet: `data/query_check.py`, `engine/strategic_map.py` (save files, not the static tables), `tools/projectile_data_tool.py`, `tools/squad_data_tool.py`. The static tables themselves are exported. See SQLite above.
- Anything that imports `pygame`: `engine/graphics_2d_pygame.py`, `twe.py`, `tools/image_tool.py`, and the two data tools.
- `tools/armor_thickness.py` is a command-line script, not a library. The slope formula lives in `penetration_calculator.py`.
- The big cycle files (`ai_human.py`, `ai_vehicle.py`, the `ai_human_vehicle_*` modules, `map_generator.py`, and the other object definitions) wait for a later chunk.

`engine/log.ts` uses `node:fs`. Importing it creates `logs/<timestamp>/` in the process working directory, same as the Python module. The game's cwd is `code/`, so Python writes `code/logs/`. A Node test run from the repo root writes `/logs/`, which is gitignored.

## Behavior in the Python that is easy to miss

These are preserved, not "fixed".

- `calculate_acceleration` builds a `results` dict and returns only the number. `GRAVITY` is `-9.8`, a signed acceleration. The `g` argument of `calculate_acceleration` defaults to `+9.81` because rolling resistance uses the magnitude. Those are two constants, not a bug.
- `get_vector_rotation` swaps the axes of a normal rotation matrix so it matches in-game coordinates. `get_rotation` calls `atan2(delta_x, delta_y)`, not `atan2(delta_y, delta_x)`.
- `get_normalized_angle` quantizes to 0.01 degrees via `round(degrees % 360, 2)`.
- `regress_to_zero` uses `if / elif`. A positive value that steps past zero is clamped to 0. A negative value with a large `time_passed` is increased by the whole step and, if it lands past the dead zone, stays positive. `regress_to_zero(-0.1, 1)` returns `0.9`. Issue #243. The port keeps that.
- `AIOptic.get_dispersion_multiplier` raises `ZeroDivisionError` when magnification and quality are still 0 and distance is 500 or more. Issue #244. The port throws the same way.
- `get_optimal_column_count` returns `1` for `amount <= 0`. The ceiling division is `-(-amount // columns)`.
- `calculate_penetration` at exactly `max_distance` (5000) still takes the interpolation branch, which asks for the column `5500`. That column is not in the table. Python raises `KeyError`. The port raises `KeyError` too.
- `get_column_coords` computes a row count and a remainder and never reads them.
- `get_random_constrained_coords_v2` prints, grows `max_size` by 1000, and raises `ValueError` after 10 tries. The spatial hash keeps one generated point per cell; a second point in the same cell replaces the index.
- `cache_check` in `math_2d` is unused.
- `world_radio.add_radio` removes that radio from every channel first, so a radio sits on one frequency. Empty channel lists are left behind. `send_message` on a frequency that was never used raises `KeyError` in Python (a missing property read in TS).
- `engine/_init_.py` is not `__init__.py`. Nothing imports it. It is not the `engine` package.
- `world_builder` imports the AI classes and `map_generator`, and those import `world_builder` back. At the bottom of the file it `importlib`-loads every module under `engine/object_defs/`. That is one cycle of 339 modules. The table lists it as a block: the AI classes and `map_generator`, then `world_builder`, then the object definitions. Do not port an object definition that imports `world_builder` before `world_builder` itself exists.

## Module order

Leaves first, `graphics_2d_pygame.py` and `twe.py` last. Generated by `python3 test/analyze_imports.py` from the real imports, plus `world_builder`'s runtime load of `object_defs`. Status is hand-maintained in that script (`PORTED`). `not-started` with an empty notes cell is the next reasonable work if it only needs modules above it. `pygame`, `sqlite3`, and `world_builder cycle` are why a row is waiting.

| # | status | module | notes |
|---:|---|---|---|
| 1 | ported | `code/ai/ai_battery.py` |  |
| 2 | ported | `code/ai/ai_consumable.py` |  |
| 3 | ported | `code/ai/ai_container.py` |  |
| 4 | not-started | `code/ai/ai_human_radio_operator.py` | leaf |
| 5 | ported | `code/ai/ai_human_vehicle_crew_action.py` |  |
| 6 | ported | `code/ai/ai_magazine.py` |  |
| 7 | ported | `code/ai/ai_medical.py` |  |
| 8 | ported | `code/ai/ai_none.py` |  |
| 9 | ported | `code/ai/ai_optic.py` |  |
| 10 | ported | `code/ai/ai_wearable.py` |  |
| 11 | ported | `code/ai/ai_wheel.py` |  |
| 12 | not-started | `code/data/query_check.py` | sqlite3 |
| 13 | not-started | `code/engine/_init_.py` | misnamed file, not a package __init__, imported by nothing, leaf |
| 14 | ported | `code/engine/battlegroup_generator.py` |  |
| 15 | ported | `code/engine/fire_mission.py` |  |
| 16 | ported | `code/engine/global_finance.py` |  |
| 17 | ported | `code/engine/log.py` |  |
| 18 | ported | `code/engine/map_object.py` |  |
| 19 | ported | `code/engine/math_2d.py` |  |
| 20 | ported | `code/engine/name_gen.py` | sqlite3 |
| 21 | ported | `code/engine/object_registry.py` |  |
| 22 | ported | `code/engine/tactical_order.py` |  |
| 23 | ported | `code/engine/vehicle_order.py` |  |
| 24 | ported | `code/engine/vehicle_role.py` |  |
| 25 | not-started | `code/tools/armor_thickness.py` | leaf |
| 26 | not-started | `code/ai/ai_animated_sprite.py` |  |
| 27 | not-started | `code/ai/ai_bank.py` |  |
| 28 | not-started | `code/ai/ai_building.py` |  |
| 29 | not-started | `code/ai/ai_dani.py` |  |
| 30 | not-started | `code/ai/ai_engine.py` |  |
| 31 | not-started | `code/ai/ai_hit_marker.py` |  |
| 32 | not-started | `code/ai/ai_human_command.py` |  |
| 33 | not-started | `code/ai/ai_human_squad_leader.py` |  |
| 34 | not-started | `code/ai/ai_human_trader.py` |  |
| 35 | not-started | `code/ai/ai_human_vehicle_driver.py` |  |
| 36 | not-started | `code/ai/ai_map_pointer.py` |  |
| 37 | not-started | `code/ai/ai_squad.py` |  |
| 38 | ported | `code/engine/hit_data.py` |  |
| 39 | not-started | `code/engine/map_square.py` |  |
| 40 | ported | `code/engine/penetration_calculator.py` | sqlite3 |
| 41 | not-started | `code/engine/self_debug_world.py` |  |
| 42 | not-started | `code/engine/vehicle_diagnostics.py` |  |
| 43 | not-started | `code/engine/world_area.py` |  |
| 44 | not-started | `code/engine/world_grid_square.py` |  |
| 45 | ported | `code/engine/world_object.py` |  |
| 46 | ported | `code/engine/world_radio.py` |  |
| 47 | not-started | `code/ai/ai_human_vehicle_commander.py` |  |
| 48 | not-started | `code/ai/ai_human_vehicle_gunner.py` |  |
| 49 | not-started | `code/ai/ai_radio.py` |  |
| 50 | not-started | `code/ai/ai_rotor.py` |  |
| 51 | not-started | `code/engine/object_defs/batteries/battery_feldfunk_2v.py` |  |
| 52 | not-started | `code/engine/object_defs/batteries/battery_vehicle_24v.py` |  |
| 53 | not-started | `code/engine/object_defs/batteries/battery_vehicle_6v.py` |  |
| 54 | not-started | `code/engine/object_defs/buildings/hangar.py` |  |
| 55 | not-started | `code/engine/object_defs/buildings/square_building.py` |  |
| 56 | not-started | `code/engine/object_defs/buildings/warehouse.py` |  |
| 57 | not-started | `code/engine/object_defs/components/bicycle_pedals.py` |  |
| 58 | not-started | `code/engine/object_defs/components/diesel.py` |  |
| 59 | not-started | `code/engine/object_defs/components/gas_80_octane.py` |  |
| 60 | not-started | `code/engine/object_defs/components/vehicle_fuel_tank.py` |  |
| 61 | not-started | `code/engine/object_defs/components/water.py` |  |
| 62 | not-started | `code/engine/object_defs/consumables/adler_cheese.py` |  |
| 63 | not-started | `code/engine/object_defs/consumables/bandage.py` |  |
| 64 | not-started | `code/engine/object_defs/consumables/beer.py` |  |
| 65 | not-started | `code/engine/object_defs/consumables/camembert_cheese.py` |  |
| 66 | not-started | `code/engine/object_defs/consumables/canned_carrots.py` |  |
| 67 | not-started | `code/engine/object_defs/consumables/canned_peas.py` |  |
| 68 | not-started | `code/engine/object_defs/consumables/champignon_cheese.py` |  |
| 69 | not-started | `code/engine/object_defs/consumables/coffee.py` |  |
| 70 | not-started | `code/engine/object_defs/consumables/cucumber.py` |  |
| 71 | not-started | `code/engine/object_defs/consumables/german_chicken.py` |  |
| 72 | not-started | `code/engine/object_defs/consumables/german_erbsensuppe.py` |  |
| 73 | not-started | `code/engine/object_defs/consumables/german_field_rations.py` |  |
| 74 | not-started | `code/engine/object_defs/consumables/german_gulaschsuppe.py` |  |
| 75 | not-started | `code/engine/object_defs/consumables/german_herrings.py` |  |
| 76 | not-started | `code/engine/object_defs/consumables/german_linsen.py` |  |
| 77 | not-started | `code/engine/object_defs/consumables/german_officer_first_aid_kit.py` |  |
| 78 | not-started | `code/engine/object_defs/consumables/german_rinderbraten.py` |  |
| 79 | not-started | `code/engine/object_defs/consumables/german_sardinen.py` |  |
| 80 | not-started | `code/engine/object_defs/consumables/german_schmalzfleisch.py` |  |
| 81 | not-started | `code/engine/object_defs/consumables/german_tomatencremesuppe.py` |  |
| 82 | not-started | `code/engine/object_defs/consumables/german_white_beans.py` |  |
| 83 | not-started | `code/engine/object_defs/consumables/green_apple.py` |  |
| 84 | not-started | `code/engine/object_defs/consumables/karwendel_cheese.py` |  |
| 85 | not-started | `code/engine/object_defs/consumables/kvass.py` |  |
| 86 | not-started | `code/engine/object_defs/consumables/pickle.py` |  |
| 87 | not-started | `code/engine/object_defs/consumables/potato.py` |  |
| 88 | not-started | `code/engine/object_defs/consumables/sauerkraut.py` |  |
| 89 | not-started | `code/engine/object_defs/consumables/schnaps.py` |  |
| 90 | not-started | `code/engine/object_defs/consumables/schokakola.py` |  |
| 91 | not-started | `code/engine/object_defs/consumables/soviet_beef_stew.py` |  |
| 92 | not-started | `code/engine/object_defs/consumables/soviet_borscht.py` |  |
| 93 | not-started | `code/engine/object_defs/consumables/soviet_chicken.py` |  |
| 94 | not-started | `code/engine/object_defs/consumables/soviet_corned_beef.py` |  |
| 95 | not-started | `code/engine/object_defs/consumables/soviet_field_rations.py` |  |
| 96 | not-started | `code/engine/object_defs/consumables/soviet_herrings.py` |  |
| 97 | not-started | `code/engine/object_defs/consumables/soviet_sardines.py` |  |
| 98 | not-started | `code/engine/object_defs/consumables/soviet_solyanka.py` |  |
| 99 | not-started | `code/engine/object_defs/consumables/soviet_white_beans.py` |  |
| 100 | not-started | `code/engine/object_defs/consumables/spam.py` |  |
| 101 | not-started | `code/engine/object_defs/consumables/turnip.py` |  |
| 102 | not-started | `code/engine/object_defs/consumables/vodka.py` |  |
| 103 | not-started | `code/engine/object_defs/consumables/wine.py` |  |
| 104 | not-started | `code/engine/object_defs/containers/blue_coffee_cup.py` |  |
| 105 | not-started | `code/engine/object_defs/containers/german_drop_canister.py` |  |
| 106 | not-started | `code/engine/object_defs/containers/german_mg_ammo_can.py` |  |
| 107 | not-started | `code/engine/object_defs/containers/jar.py` |  |
| 108 | not-started | `code/engine/object_defs/containers/small_crate.py` |  |
| 109 | not-started | `code/engine/object_defs/effects/blood_splatter.py` |  |
| 110 | not-started | `code/engine/object_defs/effects/brass.py` |  |
| 111 | not-started | `code/engine/object_defs/effects/dirt.py` |  |
| 112 | not-started | `code/engine/object_defs/effects/hit_marker.py` |  |
| 113 | not-started | `code/engine/object_defs/effects/small_blood.py` |  |
| 114 | not-started | `code/engine/object_defs/effects/small_explosion.py` |  |
| 115 | not-started | `code/engine/object_defs/effects/small_fire.py` |  |
| 116 | not-started | `code/engine/object_defs/effects/small_flash.py` |  |
| 117 | not-started | `code/engine/object_defs/effects/small_smoke.py` |  |
| 118 | not-started | `code/engine/object_defs/effects/spark.py` |  |
| 119 | not-started | `code/engine/object_defs/effects/steel_case.py` |  |
| 120 | not-started | `code/engine/object_defs/effects/tank_tracks.py` |  |
| 121 | not-started | `code/engine/object_defs/human_wearable/helmet_ssh40.py` |  |
| 122 | not-started | `code/engine/object_defs/human_wearable/helmet_stahlhelm.py` |  |
| 123 | not-started | `code/engine/object_defs/human_wearable/sn_42_body_armor.py` |  |
| 124 | not-started | `code/engine/object_defs/optics/optic_azp_37.py` |  |
| 125 | not-started | `code/engine/object_defs/optics/optic_iron_sights.py` |  |
| 126 | not-started | `code/engine/object_defs/optics/optic_kfz_2.py` |  |
| 127 | not-started | `code/engine/object_defs/optics/optic_rbl_f16.py` |  |
| 128 | not-started | `code/engine/object_defs/optics/optic_sfl_zf_1.py` |  |
| 129 | not-started | `code/engine/object_defs/optics/optic_sfl_zf_1a.py` |  |
| 130 | not-started | `code/engine/object_defs/optics/optic_tmfd_7.py` |  |
| 131 | not-started | `code/engine/object_defs/optics/optic_tsh_16.py` |  |
| 132 | not-started | `code/engine/object_defs/optics/optic_tsh_17.py` |  |
| 133 | not-started | `code/engine/object_defs/optics/optic_tzf_5b.py` |  |
| 134 | not-started | `code/engine/object_defs/optics/optic_tzf_5f.py` |  |
| 135 | not-started | `code/engine/object_defs/optics/optic_tzf_6.py` |  |
| 136 | not-started | `code/engine/object_defs/optics/optic_zf_38.py` |  |
| 137 | not-started | `code/engine/object_defs/terrain/bomb_sc250.py` |  |
| 138 | not-started | `code/engine/object_defs/terrain/brown_chair.py` |  |
| 139 | not-started | `code/engine/object_defs/terrain/coffee_beans.py` |  |
| 140 | not-started | `code/engine/object_defs/terrain/concrete_square.py` |  |
| 141 | not-started | `code/engine/object_defs/terrain/dani.py` |  |
| 142 | not-started | `code/engine/object_defs/terrain/grid_50_foot.py` |  |
| 143 | ported | `code/engine/object_defs/terrain/ground_coffee.py` |  |
| 144 | not-started | `code/engine/object_defs/terrain/ground_cover.py` |  |
| 145 | not-started | `code/engine/object_defs/terrain/pinus_sylvestris.py` |  |
| 146 | not-started | `code/engine/object_defs/terrain/road_300.py` |  |
| 147 | not-started | `code/engine/object_defs/terrain/terrain_green.py` |  |
| 148 | not-started | `code/engine/object_defs/terrain/terrain_mottled_transparent.py` |  |
| 149 | not-started | `code/engine/object_defs/terrain/wood_log.py` |  |
| 150 | not-started | `code/engine/object_defs/terrain/wood_quarter.py` |  |
| 151 | not-started | `code/engine/object_defs/vehicle_engines/bramo_323_engine.py` |  |
| 152 | not-started | `code/engine/object_defs/vehicle_engines/chrysler_flathead_straight_6_engine.py` |  |
| 153 | not-started | `code/engine/object_defs/vehicle_engines/deutz_diesel_65hp_engine.py` |  |
| 154 | not-started | `code/engine/object_defs/vehicle_engines/gaz_11_engine.py` |  |
| 155 | not-started | `code/engine/object_defs/vehicle_engines/gaz_202_engine.py` |  |
| 156 | not-started | `code/engine/object_defs/vehicle_engines/gaz_mm_engine.py` |  |
| 157 | not-started | `code/engine/object_defs/vehicle_engines/horch_38_v8_engine.py` |  |
| 158 | not-started | `code/engine/object_defs/vehicle_engines/jumo_211.py` |  |
| 159 | not-started | `code/engine/object_defs/vehicle_engines/kharkiv_v2_34_engine.py` |  |
| 160 | not-started | `code/engine/object_defs/vehicle_engines/kharkiv_v2_is_engine.py` |  |
| 161 | not-started | `code/engine/object_defs/vehicle_engines/maybach_hl120_trm_engine.py` |  |
| 162 | not-started | `code/engine/object_defs/vehicle_engines/maybach_hl230_p45_engine.py` |  |
| 163 | not-started | `code/engine/object_defs/vehicle_engines/maybach_hl42_engine.py` |  |
| 164 | not-started | `code/engine/object_defs/vehicle_engines/praga_ac_engine.py` |  |
| 165 | not-started | `code/engine/object_defs/vehicle_engines/tatra_103_engine.py` |  |
| 166 | not-started | `code/engine/object_defs/vehicle_engines/volkswagen_type_82_engine.py` |  |
| 167 | not-started | `code/engine/object_defs/vehicle_engines/zis_5_engine.py` |  |
| 168 | not-started | `code/engine/object_defs/vehicles/civilian/red_bicycle/bicycle_wheel.py` |  |
| 169 | not-started | `code/engine/object_defs/vehicles/german/german_jagdpanzer_38t_hetzer/panzer38t_wheel.py` |  |
| 170 | not-started | `code/engine/object_defs/vehicles/german/german_kubelwagen/volkswagen_wheel.py` |  |
| 171 | not-started | `code/engine/object_defs/vehicles/german/german_pak40/pak_wheel.py` |  |
| 172 | not-started | `code/engine/object_defs/vehicles/german/german_panzer_iv/panzeriv_wheel.py` |  |
| 173 | not-started | `code/engine/object_defs/vehicles/german/german_rso/rso_wheel.py` |  |
| 174 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/251_wheel.py` |  |
| 175 | not-started | `code/engine/object_defs/vehicles/german/german_stug_iii/stug_iii_wheel.py` |  |
| 176 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_37mm/gun_carriage_wheel.py` |  |
| 177 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_dodge_wc/g505_wheel.py` |  |
| 178 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_is_2/is_2_wheel.py` |  |
| 179 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_t20/t20_wheel.py` |  |
| 180 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_t34_76/t34_wheel.py` |  |
| 181 | not-started | `code/engine/world_grid_manager.py` |  |
| 182 | not-started | `code/ai/ai_human_vehicle.py` |  |
| 183 | not-started | `code/engine/object_defs/radio/feldfunk_battery_charger.py` |  |
| 184 | not-started | `code/engine/object_defs/vehicles/german/german_fa223/fa_223_rotor.py` |  |
| 185 | ported | `code/ai/ai_coffee_grinder.py` | world_builder cycle |
| 186 | not-started | `code/ai/ai_gun.py` | world_builder cycle |
| 187 | not-started | `code/ai/ai_gun_multi.py` | world_builder cycle |
| 188 | not-started | `code/ai/ai_human.py` | world_builder cycle |
| 189 | not-started | `code/ai/ai_projectile.py` | world_builder cycle |
| 190 | not-started | `code/ai/ai_throwable.py` | world_builder cycle |
| 191 | not-started | `code/ai/ai_turret.py` | world_builder cycle |
| 192 | not-started | `code/ai/ai_vehicle.py` | world_builder cycle |
| 193 | not-started | `code/engine/map_generator.py` | world_builder cycle |
| 194 | partial | `code/engine/world_builder.py` | sqlite3, world_builder cycle, partial: spawn_object and the coffee-grinder cycle only |
| 195 | ported | `code/engine/object_defs/components/coffee_grinder.py` | world_builder cycle |
| 196 | not-started | `code/engine/object_defs/components/projectile.py` | world_builder cycle |
| 197 | not-started | `code/engine/object_defs/containers/55_gallon_drum.py` | world_builder cycle |
| 198 | not-started | `code/engine/object_defs/containers/barrel.py` | world_builder cycle |
| 199 | not-started | `code/engine/object_defs/containers/coffee_tin.py` | world_builder cycle |
| 200 | not-started | `code/engine/object_defs/containers/crate.py` | world_builder cycle |
| 201 | not-started | `code/engine/object_defs/containers/crate_mp40.py` | world_builder cycle |
| 202 | not-started | `code/engine/object_defs/containers/crate_random_consumables.py` | world_builder cycle |
| 203 | not-started | `code/engine/object_defs/containers/cupboard.py` | world_builder cycle |
| 204 | not-started | `code/engine/object_defs/containers/german_fuel_can.py` | world_builder cycle |
| 205 | not-started | `code/engine/object_defs/containers/pickle_jar.py` | world_builder cycle |
| 206 | not-started | `code/engine/object_defs/humans/civilian/civilian_big_cheese.py` | world_builder cycle |
| 207 | not-started | `code/engine/object_defs/humans/civilian/civilian_man.py` | world_builder cycle |
| 208 | not-started | `code/engine/object_defs/humans/civilian/civilian_shovel_man.py` | world_builder cycle |
| 209 | not-started | `code/engine/object_defs/humans/german/heer/german_afv_crew_expert.py` | world_builder cycle |
| 210 | not-started | `code/engine/object_defs/humans/german/heer/german_afv_crew_mp40.py` | world_builder cycle |
| 211 | not-started | `code/engine/object_defs/humans/german/heer/german_afv_crew_pistol.py` | world_builder cycle |
| 212 | not-started | `code/engine/object_defs/humans/german/heer/german_fg42_type2.py` | world_builder cycle |
| 213 | not-started | `code/engine/object_defs/humans/german/heer/german_field_commander.py` | world_builder cycle |
| 214 | not-started | `code/engine/object_defs/humans/german/heer/german_g41w.py` | world_builder cycle |
| 215 | not-started | `code/engine/object_defs/humans/german/heer/german_k43.py` | world_builder cycle |
| 216 | not-started | `code/engine/object_defs/humans/german/heer/german_k43_panzerfaust_100.py` | world_builder cycle |
| 217 | not-started | `code/engine/object_defs/humans/german/heer/german_k43_sniper.py` | world_builder cycle |
| 218 | not-started | `code/engine/object_defs/humans/german/heer/german_kar98k.py` | world_builder cycle |
| 219 | not-started | `code/engine/object_defs/humans/german/heer/german_kar98k_panzerfaust.py` | world_builder cycle |
| 220 | not-started | `code/engine/object_defs/humans/german/heer/german_kar98k_schiessbecher.py` | world_builder cycle |
| 221 | not-started | `code/engine/object_defs/humans/german/heer/german_kar98k_sniper.py` | world_builder cycle |
| 222 | not-started | `code/engine/object_defs/humans/german/heer/german_kar98k_zf41.py` | world_builder cycle |
| 223 | not-started | `code/engine/object_defs/humans/german/heer/german_mechanic.py` | world_builder cycle |
| 224 | not-started | `code/engine/object_defs/humans/german/heer/german_medic.py` | world_builder cycle |
| 225 | not-started | `code/engine/object_defs/humans/german/heer/german_mg34.py` | world_builder cycle |
| 226 | not-started | `code/engine/object_defs/humans/german/heer/german_mg42.py` | world_builder cycle |
| 227 | not-started | `code/engine/object_defs/humans/german/heer/german_mp3008.py` | world_builder cycle |
| 228 | not-started | `code/engine/object_defs/humans/german/heer/german_mp40.py` | world_builder cycle |
| 229 | not-started | `code/engine/object_defs/humans/german/heer/german_mp40_feldfunk.py` | world_builder cycle |
| 230 | not-started | `code/engine/object_defs/humans/german/heer/german_mp40_feldfunk_charger.py` | world_builder cycle |
| 231 | not-started | `code/engine/object_defs/humans/german/heer/german_mp40_molotov.py` | world_builder cycle |
| 232 | not-started | `code/engine/object_defs/humans/german/heer/german_mp40_panzerfaust.py` | world_builder cycle |
| 233 | not-started | `code/engine/object_defs/humans/german/heer/german_mp40_panzerschreck.py` | world_builder cycle |
| 234 | not-started | `code/engine/object_defs/humans/german/heer/german_pilot.py` | world_builder cycle |
| 235 | not-started | `code/engine/object_defs/humans/german/heer/german_pistol_panzerschreck.py` | world_builder cycle |
| 236 | not-started | `code/engine/object_defs/humans/german/heer/german_soldier.py` | world_builder cycle |
| 237 | not-started | `code/engine/object_defs/humans/german/heer/german_stg44.py` | world_builder cycle |
| 238 | not-started | `code/engine/object_defs/humans/german/heer/german_stg44_panzerfaust.py` | world_builder cycle |
| 239 | not-started | `code/engine/object_defs/humans/german/heer/german_stg44_panzerfaust_100.py` | world_builder cycle |
| 240 | not-started | `code/engine/object_defs/humans/german/heer/german_stg44_rpg43.py` | world_builder cycle |
| 241 | not-started | `code/engine/object_defs/humans/german/heer/german_vg1_5.py` | world_builder cycle |
| 242 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager.py` | world_builder cycle |
| 243 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_fg42_type1.py` | world_builder cycle |
| 244 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_fg42_type2.py` | world_builder cycle |
| 245 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_g41w.py` | world_builder cycle |
| 246 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_k43.py` | world_builder cycle |
| 247 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_kar98k.py` | world_builder cycle |
| 248 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_kar98k_panzerfaust.py` | world_builder cycle |
| 249 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_kar98k_panzerfaust_100.py` | world_builder cycle |
| 250 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_kar98k_schiessbecher.py` | world_builder cycle |
| 251 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_mg34.py` | world_builder cycle |
| 252 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_mg42.py` | world_builder cycle |
| 253 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_mp40.py` | world_builder cycle |
| 254 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_fallschirmjager_stg44.py` | world_builder cycle |
| 255 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew.py` | world_builder cycle |
| 256 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_kar98k.py` | world_builder cycle |
| 257 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_kar98k_panzerfaust.py` | world_builder cycle |
| 258 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_kar98k_panzerfaust_100.py` | world_builder cycle |
| 259 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_mg15.py` | world_builder cycle |
| 260 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_mg34.py` | world_builder cycle |
| 261 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_mg42.py` | world_builder cycle |
| 262 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_mp40.py` | world_builder cycle |
| 263 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_pistol.py` | world_builder cycle |
| 264 | not-started | `code/engine/object_defs/humans/german/luftwaffe/german_luftwaffe_ground_crew_ppsh41.py` | world_builder cycle |
| 265 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_k43.py` | world_builder cycle |
| 266 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_kar98k.py` | world_builder cycle |
| 267 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_kar98k_panzerfaust.py` | world_builder cycle |
| 268 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_mg26t.py` | world_builder cycle |
| 269 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_mg42.py` | world_builder cycle |
| 270 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_mp35.py` | world_builder cycle |
| 271 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_mp35_panzerschreck.py` | world_builder cycle |
| 272 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_mp40.py` | world_builder cycle |
| 273 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_ppsh41.py` | world_builder cycle |
| 274 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_soldier.py` | world_builder cycle |
| 275 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_stg44.py` | world_builder cycle |
| 276 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_stg44_panzerfaust.py` | world_builder cycle |
| 277 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_stg44_panzerfaust_100.py` | world_builder cycle |
| 278 | not-started | `code/engine/object_defs/humans/german/waffen_ss/german_waffen_ss_stg44_zf4.py` | world_builder cycle |
| 279 | not-started | `code/engine/object_defs/humans/soviet/soviet_afv_crew_tt33.py` | world_builder cycle |
| 280 | not-started | `code/engine/object_defs/humans/soviet/soviet_assault_engineer_pps43.py` | world_builder cycle |
| 281 | not-started | `code/engine/object_defs/humans/soviet/soviet_dp28.py` | world_builder cycle |
| 282 | not-started | `code/engine/object_defs/humans/soviet/soviet_field_commander.py` | world_builder cycle |
| 283 | not-started | `code/engine/object_defs/humans/soviet/soviet_mechanic.py` | world_builder cycle |
| 284 | not-started | `code/engine/object_defs/humans/soviet/soviet_medic.py` | world_builder cycle |
| 285 | not-started | `code/engine/object_defs/humans/soviet/soviet_mosin_nagant.py` | world_builder cycle |
| 286 | not-started | `code/engine/object_defs/humans/soviet/soviet_mosin_nagant_sniper.py` | world_builder cycle |
| 287 | not-started | `code/engine/object_defs/humans/soviet/soviet_nagant_m1895.py` | world_builder cycle |
| 288 | not-started | `code/engine/object_defs/humans/soviet/soviet_pilot.py` | world_builder cycle |
| 289 | not-started | `code/engine/object_defs/humans/soviet/soviet_pps43.py` | world_builder cycle |
| 290 | not-started | `code/engine/object_defs/humans/soviet/soviet_pps43_molotov.py` | world_builder cycle |
| 291 | not-started | `code/engine/object_defs/humans/soviet/soviet_pps43_rpg43.py` | world_builder cycle |
| 292 | not-started | `code/engine/object_defs/humans/soviet/soviet_ppsh41.py` | world_builder cycle |
| 293 | not-started | `code/engine/object_defs/humans/soviet/soviet_ptrs_41.py` | world_builder cycle |
| 294 | not-started | `code/engine/object_defs/humans/soviet/soviet_soldier.py` | world_builder cycle |
| 295 | not-started | `code/engine/object_defs/humans/soviet/soviet_svt40.py` | world_builder cycle |
| 296 | not-started | `code/engine/object_defs/humans/soviet/soviet_svt40_sniper.py` | world_builder cycle |
| 297 | not-started | `code/engine/object_defs/humans/soviet/soviet_tt33.py` | world_builder cycle |
| 298 | not-started | `code/engine/object_defs/radio/radio_feldfu_b.py` | world_builder cycle |
| 299 | not-started | `code/engine/object_defs/terrain/german_field_shovel.py` | world_builder cycle |
| 300 | not-started | `code/engine/object_defs/terrain/german_folding_shovel.py` | world_builder cycle |
| 301 | not-started | `code/engine/object_defs/vehicles/civilian/red_bicycle/red_bicycle.py` | world_builder cycle |
| 302 | not-started | `code/engine/object_defs/vehicles/german/german_8cm_mortar/german_8cm_mortar.py` | world_builder cycle |
| 303 | not-started | `code/engine/object_defs/vehicles/german/german_8cm_mortar/german_8cm_mortar_turret.py` | world_builder cycle |
| 304 | not-started | `code/engine/object_defs/vehicles/german/german_fa223/german_fa_223_drache.py` | world_builder cycle |
| 305 | not-started | `code/engine/object_defs/vehicles/german/german_ig_18/german_ig_18.py` | world_builder cycle |
| 306 | not-started | `code/engine/object_defs/vehicles/german/german_ig_18/ig18_turret.py` | world_builder cycle |
| 307 | not-started | `code/engine/object_defs/vehicles/german/german_jagdpanzer_38t_hetzer/german_jagdpanzer_38t_hetzer.py` | world_builder cycle |
| 308 | not-started | `code/engine/object_defs/vehicles/german/german_jagdpanzer_38t_hetzer/jagdpanzer_38t_main_gun.py` | world_builder cycle |
| 309 | not-started | `code/engine/object_defs/vehicles/german/german_jagdpanzer_38t_hetzer/remote_mg34_turret.py` | world_builder cycle |
| 310 | not-started | `code/engine/object_defs/vehicles/german/german_jagdpanzer_iv/german_jagdpanzer_iv.py` | world_builder cycle |
| 311 | not-started | `code/engine/object_defs/vehicles/german/german_jagdpanzer_iv/german_jagdpanzer_iv_late.py` | world_builder cycle |
| 312 | not-started | `code/engine/object_defs/vehicles/german/german_jagdpanzer_iv/jagdpanzer_iv_main_gun.py` | world_builder cycle |
| 313 | not-started | `code/engine/object_defs/vehicles/german/german_jagdpanzer_iv/remote_mg42_turret.py` | world_builder cycle |
| 314 | not-started | `code/engine/object_defs/vehicles/german/german_ju88/german_ju88.py` | world_builder cycle |
| 315 | not-started | `code/engine/object_defs/vehicles/german/german_kubelwagen/german_kubelwagen.py` | world_builder cycle |
| 316 | not-started | `code/engine/object_defs/vehicles/german/german_kubelwagen/german_kubelwagen_camo.py` | world_builder cycle |
| 317 | not-started | `code/engine/object_defs/vehicles/german/german_mg151_ground/german_mg151_ground.py` | world_builder cycle |
| 318 | not-started | `code/engine/object_defs/vehicles/german/german_mg151_ground/mg151_ground_turret.py` | world_builder cycle |
| 319 | not-started | `code/engine/object_defs/vehicles/german/german_military_bicycle/german_military_bicycle.py` | world_builder cycle |
| 320 | not-started | `code/engine/object_defs/vehicles/german/german_pak40/german_pak40.py` | world_builder cycle |
| 321 | not-started | `code/engine/object_defs/vehicles/german/german_pak40/pak40_turret.py` | world_builder cycle |
| 322 | not-started | `code/engine/object_defs/vehicles/german/german_panzer_iv/german_panzer_iv_ausf_g.py` | world_builder cycle |
| 323 | not-started | `code/engine/object_defs/vehicles/german/german_panzer_iv/german_panzer_iv_ausf_h.py` | world_builder cycle |
| 324 | not-started | `code/engine/object_defs/vehicles/german/german_panzer_iv/german_panzer_iv_ausf_j.py` | world_builder cycle |
| 325 | not-started | `code/engine/object_defs/vehicles/german/german_panzer_iv/panzer_iv_g_turret.py` | world_builder cycle |
| 326 | not-started | `code/engine/object_defs/vehicles/german/german_panzer_iv/panzer_iv_h_turret.py` | world_builder cycle |
| 327 | not-started | `code/engine/object_defs/vehicles/german/german_panzer_iv/panzer_iv_hull_mg.py` | world_builder cycle |
| 328 | not-started | `code/engine/object_defs/vehicles/german/german_panzer_iv/panzer_iv_j_turret.py` | world_builder cycle |
| 329 | not-started | `code/engine/object_defs/vehicles/german/german_panzer_vi/german_panzer_vi_ausf_e.py` | world_builder cycle |
| 330 | not-started | `code/engine/object_defs/vehicles/german/german_panzer_vi/german_panzer_vi_ausf_e_camo1.py` | world_builder cycle |
| 331 | not-started | `code/engine/object_defs/vehicles/german/german_panzer_vi/nahverteidigungswaffe_turret.py` | world_builder cycle |
| 332 | not-started | `code/engine/object_defs/vehicles/german/german_panzer_vi/panzer_vi_ausf_e_hull_mg.py` | world_builder cycle |
| 333 | not-started | `code/engine/object_defs/vehicles/german/german_panzer_vi/panzer_vi_ausf_e_turret.py` | world_builder cycle |
| 334 | not-started | `code/engine/object_defs/vehicles/german/german_panzerjager_tiger_p/elefant_turret.py` | world_builder cycle |
| 335 | not-started | `code/engine/object_defs/vehicles/german/german_panzerjager_tiger_p/german_panzerjager_tiger_p_elefant.py` | world_builder cycle |
| 336 | not-started | `code/engine/object_defs/vehicles/german/german_panzerjager_tiger_p/german_panzerjager_tiger_p_elefant_camo1.py` | world_builder cycle |
| 337 | not-started | `code/engine/object_defs/vehicles/german/german_panzerjager_tiger_p/german_panzerjager_tiger_p_elefant_camo2.py` | world_builder cycle |
| 338 | not-started | `code/engine/object_defs/vehicles/german/german_rso/german_rso.py` | world_builder cycle |
| 339 | not-started | `code/engine/object_defs/vehicles/german/german_rso/german_rso_pak.py` | world_builder cycle |
| 340 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_10/german_sd_kfz_10.py` | world_builder cycle |
| 341 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_10/german_sd_kfz_10_base.py` | world_builder cycle |
| 342 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_10/german_sd_kfz_10_camo.py` | world_builder cycle |
| 343 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_222/german_sd_kfz_222.py` | world_builder cycle |
| 344 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_222/german_sd_kfz_222_camo.py` | world_builder cycle |
| 345 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_222/sd_kfz_222_turret.py` | world_builder cycle |
| 346 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_234/234_1_turret.py` | world_builder cycle |
| 347 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_234/234_2_turret.py` | world_builder cycle |
| 348 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_234/german_sd_kfz_234_1.py` | world_builder cycle |
| 349 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_234/german_sd_kfz_234_2.py` | world_builder cycle |
| 350 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_234/german_sd_kfz_234_base.py` | world_builder cycle |
| 351 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/251_21_turret.py` | world_builder cycle |
| 352 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/251_2_turret.py` | world_builder cycle |
| 353 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/251_9_late_turret.py` | world_builder cycle |
| 354 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/251_9_turret.py` | world_builder cycle |
| 355 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/251_pak40_turret.py` | world_builder cycle |
| 356 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_1.py` | world_builder cycle |
| 357 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_2.py` | world_builder cycle |
| 358 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_21.py` | world_builder cycle |
| 359 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_22.py` | world_builder cycle |
| 360 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_23.py` | world_builder cycle |
| 361 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_9.py` | world_builder cycle |
| 362 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_9_late.py` | world_builder cycle |
| 363 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/german_sd_kfz_251_base.py` | world_builder cycle |
| 364 | not-started | `code/engine/object_defs/vehicles/german/german_sd_kfz_251/sd_kfz_251_mg34_turret.py` | world_builder cycle |
| 365 | not-started | `code/engine/object_defs/vehicles/german/german_smg42/german_smg42.py` | world_builder cycle |
| 366 | not-started | `code/engine/object_defs/vehicles/german/german_smg42/smg42_turret.py` | world_builder cycle |
| 367 | not-started | `code/engine/object_defs/vehicles/german/german_stug_iii/german_stug_iii_ausf_g.py` | world_builder cycle |
| 368 | not-started | `code/engine/object_defs/vehicles/german/german_stug_iii/german_stug_iii_ausf_g_camo1.py` | world_builder cycle |
| 369 | not-started | `code/engine/object_defs/vehicles/german/german_stug_iii/stug_iii_ausf_g_main_gun.py` | world_builder cycle |
| 370 | not-started | `code/engine/object_defs/vehicles/german/german_t34_747r/german_t34_747r.py` | world_builder cycle |
| 371 | not-started | `code/engine/object_defs/vehicles/german/german_t34_747r/german_t34_747r_camo.py` | world_builder cycle |
| 372 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_37mm/37mm_m1939_61k_turret.py` | world_builder cycle |
| 373 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_37mm/soviet_37mm_m1939_61k_aa_gun_carriage.py` | world_builder cycle |
| 374 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_82mm_mortar/soviet_82mm_mortar.py` | world_builder cycle |
| 375 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_82mm_mortar/soviet_82mm_mortar_turret.py` | world_builder cycle |
| 376 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_ba64/ba_64_turret.py` | world_builder cycle |
| 377 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_ba64/soviet_ba_64.py` | world_builder cycle |
| 378 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_dodge_wc/soviet_dodge_g505_wc.py` | world_builder cycle |
| 379 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_gaz_61/soviet_gaz_61.py` | world_builder cycle |
| 380 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_is_2/is_2_turret.py` | world_builder cycle |
| 381 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_is_2/soviet_is_2.py` | world_builder cycle |
| 382 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_su_100/soviet_su_100.py` | world_builder cycle |
| 383 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_su_100/su_100_turret.py` | world_builder cycle |
| 384 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_su_76/soviet_su_76.py` | world_builder cycle |
| 385 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_su_76/su_76_turret.py` | world_builder cycle |
| 386 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_su_85/soviet_su_85.py` | world_builder cycle |
| 387 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_su_85/soviet_su_85m.py` | world_builder cycle |
| 388 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_su_85/su_85_turret.py` | world_builder cycle |
| 389 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_su_85/su_85m_turret.py` | world_builder cycle |
| 390 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_t20/soviet_t20.py` | world_builder cycle |
| 391 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_t20/t20_turret.py` | world_builder cycle |
| 392 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_t34_76/soviet_t34_76_model_1943.py` | world_builder cycle |
| 393 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_t34_76/t34_76_model_1943_turret.py` | world_builder cycle |
| 394 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_t34_76/t34_hull_mg_turret.py` | world_builder cycle |
| 395 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_t34_85/soviet_t34_85.py` | world_builder cycle |
| 396 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_t34_85/t34_85_turret.py` | world_builder cycle |
| 397 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_t70/soviet_t70.py` | world_builder cycle |
| 398 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_t70/t70_turret.py` | world_builder cycle |
| 399 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_zis_3_76mm_field_gun/soviet_zis_3.py` | world_builder cycle |
| 400 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_zis_3_76mm_field_gun/soviet_zis_3_turret.py` | world_builder cycle |
| 401 | not-started | `code/engine/object_defs/vehicles/soviet/soviet_zis_5/gimp/soviet_zis_5.py` | world_builder cycle |
| 402 | not-started | `code/engine/object_defs/weapons/guns/100mm_d_10.py` | world_builder cycle |
| 403 | not-started | `code/engine/object_defs/weapons/guns/122mm_d_25t.py` | world_builder cycle |
| 404 | not-started | `code/engine/object_defs/weapons/guns/1911.py` | world_builder cycle |
| 405 | not-started | `code/engine/object_defs/weapons/guns/2cm_kwk38_l55.py` | world_builder cycle |
| 406 | not-started | `code/engine/object_defs/weapons/guns/37mm_m1939_k61.py` | world_builder cycle |
| 407 | not-started | `code/engine/object_defs/weapons/guns/45mm_19k.py` | world_builder cycle |
| 408 | not-started | `code/engine/object_defs/weapons/guns/5cm_kwk39_l60.py` | world_builder cycle |
| 409 | not-started | `code/engine/object_defs/weapons/guns/75mm_kwk37_l24.py` | world_builder cycle |
| 410 | not-started | `code/engine/object_defs/weapons/guns/75mm_kwk40_l43.py` | world_builder cycle |
| 411 | not-started | `code/engine/object_defs/weapons/guns/75mm_kwk40_l48.py` | world_builder cycle |
| 412 | not-started | `code/engine/object_defs/weapons/guns/75mm_leig18.py` | world_builder cycle |
| 413 | not-started | `code/engine/object_defs/weapons/guns/75mm_pak40.py` | world_builder cycle |
| 414 | not-started | `code/engine/object_defs/weapons/guns/76mm_m1940_f34.py` | world_builder cycle |
| 415 | not-started | `code/engine/object_defs/weapons/guns/7_5cm_pak39_L48.py` | world_builder cycle |
| 416 | not-started | `code/engine/object_defs/weapons/guns/82mm_bm37.py` | world_builder cycle |
| 417 | not-started | `code/engine/object_defs/weapons/guns/85mm_d_5s.py` | world_builder cycle |
| 418 | not-started | `code/engine/object_defs/weapons/guns/85mm_zis_s_53.py` | world_builder cycle |
| 419 | not-started | `code/engine/object_defs/weapons/guns/8_8cm_kwk36_l56.py` | world_builder cycle |
| 420 | not-started | `code/engine/object_defs/weapons/guns/8_8cm_pak43_l71.py` | world_builder cycle |
| 421 | not-started | `code/engine/object_defs/weapons/guns/8cmGrW34.py` | world_builder cycle |
| 422 | not-started | `code/engine/object_defs/weapons/guns/c96.py` | world_builder cycle |
| 423 | not-started | `code/engine/object_defs/weapons/guns/c96_red_9.py` | world_builder cycle |
| 424 | not-started | `code/engine/object_defs/weapons/guns/dp28.py` | world_builder cycle |
| 425 | not-started | `code/engine/object_defs/weapons/guns/dtm.py` | world_builder cycle |
| 426 | not-started | `code/engine/object_defs/weapons/guns/fg42_type1.py` | world_builder cycle |
| 427 | not-started | `code/engine/object_defs/weapons/guns/fg42_type2.py` | world_builder cycle |
| 428 | not-started | `code/engine/object_defs/weapons/guns/g41w.py` | world_builder cycle |
| 429 | not-started | `code/engine/object_defs/weapons/guns/k43.py` | world_builder cycle |
| 430 | not-started | `code/engine/object_defs/weapons/guns/k43_sniper.py` | world_builder cycle |
| 431 | not-started | `code/engine/object_defs/weapons/guns/kampfpistole.py` | world_builder cycle |
| 432 | not-started | `code/engine/object_defs/weapons/guns/kar98k.py` | world_builder cycle |
| 433 | not-started | `code/engine/object_defs/weapons/guns/kar98k_schiessbecher.py` | world_builder cycle |
| 434 | not-started | `code/engine/object_defs/weapons/guns/kar98k_sniper.py` | world_builder cycle |
| 435 | not-started | `code/engine/object_defs/weapons/guns/kar98k_zf41.py` | world_builder cycle |
| 436 | not-started | `code/engine/object_defs/weapons/guns/luger_p08.py` | world_builder cycle |
| 437 | not-started | `code/engine/object_defs/weapons/guns/mg15.py` | world_builder cycle |
| 438 | not-started | `code/engine/object_defs/weapons/guns/mg151_15.py` | world_builder cycle |
| 439 | not-started | `code/engine/object_defs/weapons/guns/mg151_20.py` | world_builder cycle |
| 440 | not-started | `code/engine/object_defs/weapons/guns/mg151_drilling.py` | world_builder cycle |
| 441 | not-started | `code/engine/object_defs/weapons/guns/mg26t.py` | world_builder cycle |
| 442 | not-started | `code/engine/object_defs/weapons/guns/mg34.py` | world_builder cycle |
| 443 | not-started | `code/engine/object_defs/weapons/guns/mg42.py` | world_builder cycle |
| 444 | not-started | `code/engine/object_defs/weapons/guns/mosin_nagant.py` | world_builder cycle |
| 445 | not-started | `code/engine/object_defs/weapons/guns/mosin_nagant_sniper.py` | world_builder cycle |
| 446 | not-started | `code/engine/object_defs/weapons/guns/mp3008.py` | world_builder cycle |
| 447 | not-started | `code/engine/object_defs/weapons/guns/mp35.py` | world_builder cycle |
| 448 | not-started | `code/engine/object_defs/weapons/guns/mp40.py` | world_builder cycle |
| 449 | not-started | `code/engine/object_defs/weapons/guns/nagant_m1895.py` | world_builder cycle |
| 450 | not-started | `code/engine/object_defs/weapons/guns/nahverteidigungswaffe.py` | world_builder cycle |
| 451 | not-started | `code/engine/object_defs/weapons/guns/ppk.py` | world_builder cycle |
| 452 | not-started | `code/engine/object_defs/weapons/guns/pps43.py` | world_builder cycle |
| 453 | not-started | `code/engine/object_defs/weapons/guns/ppsh41.py` | world_builder cycle |
| 454 | not-started | `code/engine/object_defs/weapons/guns/ptrs_41.py` | world_builder cycle |
| 455 | not-started | `code/engine/object_defs/weapons/guns/stg44.py` | world_builder cycle |
| 456 | not-started | `code/engine/object_defs/weapons/guns/stg44_zf4.py` | world_builder cycle |
| 457 | not-started | `code/engine/object_defs/weapons/guns/svt40.py` | world_builder cycle |
| 458 | not-started | `code/engine/object_defs/weapons/guns/svt40_sniper.py` | world_builder cycle |
| 459 | not-started | `code/engine/object_defs/weapons/guns/tt33.py` | world_builder cycle |
| 460 | not-started | `code/engine/object_defs/weapons/guns/vg1_5.py` | world_builder cycle |
| 461 | not-started | `code/engine/object_defs/weapons/guns/walther_p38.py` | world_builder cycle |
| 462 | not-started | `code/engine/object_defs/weapons/magazines/100mm_d_10_magazine.py` | world_builder cycle |
| 463 | not-started | `code/engine/object_defs/weapons/magazines/122mm_d_25t_magazine.py` | world_builder cycle |
| 464 | not-started | `code/engine/object_defs/weapons/magazines/1911_magazine.py` | world_builder cycle |
| 465 | not-started | `code/engine/object_defs/weapons/magazines/2cm_kwk38_l55_magazine.py` | world_builder cycle |
| 466 | not-started | `code/engine/object_defs/weapons/magazines/37mm_m1939_k61_magazine.py` | world_builder cycle |
| 467 | not-started | `code/engine/object_defs/weapons/magazines/45mm_19k_magazine.py` | world_builder cycle |
| 468 | not-started | `code/engine/object_defs/weapons/magazines/5cm_kwk39_l60_magazine.py` | world_builder cycle |
| 469 | not-started | `code/engine/object_defs/weapons/magazines/75mm_kwk37_l24_magazine.py` | world_builder cycle |
| 470 | not-started | `code/engine/object_defs/weapons/magazines/75mm_kwk40_l43_magazine.py` | world_builder cycle |
| 471 | not-started | `code/engine/object_defs/weapons/magazines/75mm_kwk40_l48_magazine.py` | world_builder cycle |
| 472 | not-started | `code/engine/object_defs/weapons/magazines/75mm_leig18_magazine.py` | world_builder cycle |
| 473 | not-started | `code/engine/object_defs/weapons/magazines/75mm_pak40_magazine.py` | world_builder cycle |
| 474 | not-started | `code/engine/object_defs/weapons/magazines/76mm_m1940_f34_magazine.py` | world_builder cycle |
| 475 | not-started | `code/engine/object_defs/weapons/magazines/7_5cm_pak39_L48_magazine.py` | world_builder cycle |
| 476 | not-started | `code/engine/object_defs/weapons/magazines/82mm_bm37_magazine.py` | world_builder cycle |
| 477 | not-started | `code/engine/object_defs/weapons/magazines/85mm_zis_s_53_magazine.py` | world_builder cycle |
| 478 | not-started | `code/engine/object_defs/weapons/magazines/8_8cm_kwk36_l56_magazine.py` | world_builder cycle |
| 479 | not-started | `code/engine/object_defs/weapons/magazines/8_8cm_pak43_l71_magazine.py` | world_builder cycle |
| 480 | not-started | `code/engine/object_defs/weapons/magazines/GrW34_magazine.py` | world_builder cycle |
| 481 | not-started | `code/engine/object_defs/weapons/magazines/c96_magazine.py` | world_builder cycle |
| 482 | not-started | `code/engine/object_defs/weapons/magazines/c96_red_9_magazine.py` | world_builder cycle |
| 483 | not-started | `code/engine/object_defs/weapons/magazines/dp28_magazine.py` | world_builder cycle |
| 484 | not-started | `code/engine/object_defs/weapons/magazines/dtm_magazine.py` | world_builder cycle |
| 485 | not-started | `code/engine/object_defs/weapons/magazines/fg42_type1_magazine.py` | world_builder cycle |
| 486 | not-started | `code/engine/object_defs/weapons/magazines/fg42_type2_magazine.py` | world_builder cycle |
| 487 | not-started | `code/engine/object_defs/weapons/magazines/g41w_magazine.py` | world_builder cycle |
| 488 | not-started | `code/engine/object_defs/weapons/magazines/k43_magazine.py` | world_builder cycle |
| 489 | not-started | `code/engine/object_defs/weapons/magazines/kampfpistole_magazine.py` | world_builder cycle |
| 490 | not-started | `code/engine/object_defs/weapons/magazines/kar98k_magazine.py` | world_builder cycle |
| 491 | not-started | `code/engine/object_defs/weapons/magazines/luger_p08_magazine.py` | world_builder cycle |
| 492 | not-started | `code/engine/object_defs/weapons/magazines/mg151_15_belt.py` | world_builder cycle |
| 493 | not-started | `code/engine/object_defs/weapons/magazines/mg151_20_belt.py` | world_builder cycle |
| 494 | not-started | `code/engine/object_defs/weapons/magazines/mg15_drum_magazine.py` | world_builder cycle |
| 495 | not-started | `code/engine/object_defs/weapons/magazines/mg26t_magazine.py` | world_builder cycle |
| 496 | not-started | `code/engine/object_defs/weapons/magazines/mg34_belt.py` | world_builder cycle |
| 497 | not-started | `code/engine/object_defs/weapons/magazines/mg34_drum_magazine.py` | world_builder cycle |
| 498 | not-started | `code/engine/object_defs/weapons/magazines/mosin_magazine.py` | world_builder cycle |
| 499 | not-started | `code/engine/object_defs/weapons/magazines/mp3008_magazine.py` | world_builder cycle |
| 500 | not-started | `code/engine/object_defs/weapons/magazines/mp35_magazine.py` | world_builder cycle |
| 501 | not-started | `code/engine/object_defs/weapons/magazines/mp40_magazine.py` | world_builder cycle |
| 502 | not-started | `code/engine/object_defs/weapons/magazines/nagant_m1895_magazine.py` | world_builder cycle |
| 503 | not-started | `code/engine/object_defs/weapons/magazines/p38_magazine.py` | world_builder cycle |
| 504 | not-started | `code/engine/object_defs/weapons/magazines/panzerfaust_100_magazine.py` | world_builder cycle |
| 505 | not-started | `code/engine/object_defs/weapons/magazines/panzerfaust_60_magazine.py` | world_builder cycle |
| 506 | not-started | `code/engine/object_defs/weapons/magazines/panzerschreck_magazine.py` | world_builder cycle |
| 507 | not-started | `code/engine/object_defs/weapons/magazines/ppk_magazine.py` | world_builder cycle |
| 508 | not-started | `code/engine/object_defs/weapons/magazines/pps43_magazine.py` | world_builder cycle |
| 509 | not-started | `code/engine/object_defs/weapons/magazines/ppsh41_box_magazine.py` | world_builder cycle |
| 510 | not-started | `code/engine/object_defs/weapons/magazines/ppsh41_drum_magazine.py` | world_builder cycle |
| 511 | not-started | `code/engine/object_defs/weapons/magazines/ptrs_41_magazine.py` | world_builder cycle |
| 512 | not-started | `code/engine/object_defs/weapons/magazines/schiessbecher_grenade.py` | world_builder cycle |
| 513 | not-started | `code/engine/object_defs/weapons/magazines/schiessbecher_grenade_heat.py` | world_builder cycle |
| 514 | not-started | `code/engine/object_defs/weapons/magazines/stg44_magazine.py` | world_builder cycle |
| 515 | not-started | `code/engine/object_defs/weapons/magazines/svt40_magazine.py` | world_builder cycle |
| 516 | not-started | `code/engine/object_defs/weapons/magazines/tt33_magazine.py` | world_builder cycle |
| 517 | not-started | `code/engine/object_defs/weapons/throwables/model24.py` | world_builder cycle |
| 518 | not-started | `code/engine/object_defs/weapons/throwables/molotov_cocktail.py` | world_builder cycle |
| 519 | not-started | `code/engine/object_defs/weapons/throwables/panzerfaust_100.py` | world_builder cycle |
| 520 | not-started | `code/engine/object_defs/weapons/throwables/panzerfaust_60.py` | world_builder cycle |
| 521 | not-started | `code/engine/object_defs/weapons/throwables/panzerschreck.py` | world_builder cycle |
| 522 | not-started | `code/engine/object_defs/weapons/throwables/rg_42_grenade.py` | world_builder cycle |
| 523 | not-started | `code/engine/object_defs/weapons/throwables/rpg43.py` | world_builder cycle |
| 524 | not-started | `code/ai/ai_faction_strategic.py` |  |
| 525 | not-started | `code/engine/game_menu.py` |  |
| 526 | not-started | `code/engine/squad_builder.py` |  |
| 527 | not-started | `code/engine/strategic_menu.py` |  |
| 528 | not-started | `code/engine/world_menu.py` |  |
| 529 | not-started | `code/ai/ai_faction_tactical.py` |  |
| 530 | not-started | `code/engine/world.py` |  |
| 531 | not-started | `code/engine/strategic_map.py` | sqlite3 |
| 532 | not-started | `code/tools/projectile_data_tool.py` | pygame, sqlite3 |
| 533 | not-started | `code/tools/squad_data_tool.py` | pygame, sqlite3 |
| 534 | not-started | `code/tools/image_tool.py` | pygame |
| 535 | not-started | `code/engine/graphics_2d_pygame.py` | pygame |
| 536 | not-started | `code/twe.py` | pygame |
