# Universal Game Core Vertical Slice (`x86_64-linux-elf64`, Pure GS)

Minimal, zero-libc deterministic simulation vertical slice implementing the canonical contract from `docs/UNIVERSAL_PLATFORM_CAPABILITIES_AND_GAME_EXAM.md` strictly on existing pure-GS capabilities (no compiler hacks, no new dialects, no new `.c`):

```text
WorldState + InputEvents + dt -> VerifiedNewState -> GraphicsCmds, AudioEvents, Output
```

## Files
- `game_core.gs` — pure deterministic simulation kernel (non-recursive Frame ABI v1, 1 region of 64 `i32` slots, zero syscalls, zero wall-clock I/O).
  - `mode=0` (`STEP`): bounds clamping, collision detection, score/combo progression, deterministic LCG target respawn, `GraphicsCmds`, `AudioEvents`, `Output`, `state_hash`, fail-closed on invalid `dt` (`1..100 ms`), input axes (`-1|0|1`), action (`0|1`), or state invariants.
  - `mode=1` (`MIGRATE_V1_TO_V2`): `SaveV1 -> SaveV2` migration with fail-closed magic/version/bounds validation.
  - `mode=2` (`VALIDATE_STATE`): world invariant + checksum verification.
  - `mode=3` (`SELFTEST`): in-ELF deterministic assertions (`8/8 PASS`).
- `game_core.elf` — zero-libc ELF64 (`82,746 B`, `sha256=158124cd9b9cd87620e869cdb1cb13af7fd596bb63b500bd94eca335eb899b22`).
- `capabilities-required.json` — declared capabilities cross-checked against `ci/platform-capabilities.json` (fail-closed).
- `SHA256SUMS` — checksums for `game_core.gs`, `game_core.elf`, and `capabilities-required.json`.
- Verifier: `scripts/verify-universal-game-exam.py` (intentionally not named `scripts/test-*.py` to avoid disturbing `ci/mandatory-checks.json`).

## Build & Verify
```sh
env -i ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  examples/universal-game-exam/game_core.gs /tmp/game_core.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 64,0,0,0,0,0,0,0 --region-result

python3 scripts/verify-universal-game-exam.py
```

## Verified Results (`2026-12-26`, `de3`)
- Deterministic rebuild: `2/2` bit-exact under `env -i` (`82,746 B`, zero-libc ELF64).
- Capabilities check: `PLATFORM_CAPS_PASS` (`6/6` required capabilities checked against `x86_64-linux-elf64`).
- In-ELF selftest: `8/8 PASS`.
- Negative fail-closed tests: `9/9 PASS` (`bad_mode`, `dt_zero`, `dt_neg`, `dt_over`, `bad_mx`, `bad_my`, `bad_act`, `oob_player_x`, `bad_state_ver`).
- `SaveV1 -> SaveV2` migration + hash tamper rejection: `PASS`.
- Deterministic replay: `1,200` ticks, exact byte-for-byte final state match (`final_score=12`, `final_collisions=1`, `final_hash=990247305`).
- Honest cold-subprocess-per-tick timing (`1,200` ticks vs `16.7 ms` 60 fps target):
  - `p50_ms=0.432`, `p95_ms=1.395`, `p99_ms=7.357`, `max_ms=21.259`, `jitter_ms=0.484`, `missed_budget_count=1/1200`.

## Core / Stdlib Limitations (Strict 2-Context Rule)
1. **Frame ABI v1 `ints` regions carry signed `i32` (`<II64i` wire format: 8 B header + 64×4 B payload), not `i64`.**
   - *Contexts (2+):* `games` (large seeds/IDs/scores), `servers_and_db` / `system_and_compute` (64-bit hashes, monotonic timestamps, ledger amounts).
   - *Action:* Keep `game_core.gs` strictly within `i32` bounds; track 64-bit region ABI in a dedicated compiler/runtime task.
2. **Multi-term `&&` condition directly inside `?:` with a large `let` branch mis-evaluated `magic != 1446199601` in `g_do_migrate_v1_to_v2` (accepted `magic=999` and `0`).**
   - Extracting the guard into a helper predicate function (`g_valid_v1`) fixed it cleanly without compiler changes.
   - *Contexts (2+):* `games` (save/state invariant guards), `servers_and_db` (protocol/header validation gates).
   - *Action:* File dedicated compiler regression test + codegen audit task (no ad-hoc hack here).
3. **No native `audio` device adapter on `x86_64-linux-elf64` (`planned` in `ci/platform-capabilities.json`).**
   - *Contexts (2+):* `games`, `interactive_apps` (UI/accessibility cues).
   - *Action:* Core emits typed `AudioEvents` in the region buffer only; device output remains deferred fail-closed.
4. **Cold fork+exec per tick causes rare tail spikes (`max_ms=21.259`, `missed_budget_count=1/1200` vs `16.7 ms` target).**
   - *Contexts (2+):* `games` (60 fps frame loop), `interactive_apps` / `servers_and_db` (persistent worker/event loop).
   - *Action:* Track a persistent batch/session runner contract for zero-jitter frame execution.
