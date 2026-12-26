# `apps/pure-gs/game-loop` — Pure-GS 60 FPS (`16.67 ms`) Game-Loop Skeleton

Phase 4 skeleton of the GS Code 4-phase plan (`2026-12-26 19:55 MSK`).
Strictly pure-GS (`0` `.c`, `0` `.s`), zero-libc, single pre-allocated `64 KiB` `mmap` arena with zero heap allocations per frame.

## What It Provides
- Fixed timestep: `dt = 16,666 us` (60 FPS), `600` ticks = `10s` virtual time.
- Deterministic simulation state:
  - `16x16` tilemap (`0=floor`, `1=wall`, `2=coin`, `3=hazard`) at offset `0..255`.
  - `16` entities (`64 B` each) at offset `1024..2047` with wall bounce, coin pickup, hazard damage, and player AABB collisions.
  - `64`-slot deterministic input ring buffer at offset `2048..3071`.
- Dual serializable frame buffer (offset `4096..5887`):
  - `16x16` ASCII viewport (`4096..4351`).
  - `16x16` `RGBA8888` framebuffer (`4352..5375`).
  - Draw-command ring (`G4FM` magic + `16` entity draw commands at `5376..5887`).
- Built-in `600`-tick selftest checking exact `p99_us < 16666`, `over == 0`, `cols > 0`, and deterministic 64-bit `state_h` + `frame_h`.

## Build & Verify
```sh
TMPD=$(mktemp -d /tmp/gs_gameloop.XXXXXX)
trap 'rm -rf "$TMPD"' EXIT
./bootstrap/gs-seed.x86_64.elf --det-compile apps/pure-gs/game-loop/main.gs "$TMPD/g1.elf"
./bootstrap/gs-seed.x86_64.elf --det-compile apps/pure-gs/game-loop/main.gs "$TMPD/g2.elf"
sha256sum "$TMPD/g1.elf" "$TMPD/g2.elf"   # DET=2/2
./bootstrap/gs-seed.x86_64.elf --check-elf64 "$TMPD/g1.elf"
env -i PATH="" "$TMPD/g1.elf" --selftest
env -i PATH="" "$TMPD/g1.elf" --frame
```

## Notes
- Reuses zero-libc patterns without duplicating `tools/gsd/gs_game60_exam.gs` or `examples/universal-game-exam/game_core.gs`.
- WASM32 parity can be verified via the existing emitter (`src/selfhost/wasm32-mvp.gs`) and `node`.
