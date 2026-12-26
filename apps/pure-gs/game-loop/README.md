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

## Verified Measurements (`de3-netcup`, 2026-12-26)

### Full `600`-tick `x86_64` Zero-Libc ELF64 (`main.gs`)
- Build: `bootstrap/gs-seed.x86_64.elf --det-compile` -> `42,942 B`, `DET=2/2`, `zero_libc=1`
- SHA-256: `6c1e047a46dfc6d33b3487f4b4fb6dcb9cca95e3ae602d889d54d2905918cee1`
- Selftest (`env -i PATH=""`): `avg=32–34 us`, `p99=42–71 us` (vs `16,666 us` budget), `max=179–545 us`, `over=0`, `col=287`, `coin=6`
- Deterministic hashes (identical across all runs): `sh=28c4af9101402f96`, `fh=7136c05c55104a4b`

### 3-Way Multi-Arch Tick Kernel Parity via `GS-TIR v1` (`tools/gs-typed-ir/gs_typed_ir_compiler.gs`, `b0f3762e4`)
Single straight-line Typed SSA IR tick kernel (`struct Entity`, boundary reflect `[100..1499]`, AABB collision, `select`, `mix64` hash) compiled to all 3 targets:
- `x86_64 ELF64` (`2,160 B`, native): `0x29e327cbcc8eb218`
- `AArch64 ELF64` (`1,824 B`, `qemu-aarch64`): `0x29e327cbcc8eb218`
- `WASM32` (`685 B`, `node v22.23.5`): `0x29e327cbcc8eb218`
- 3-way parity: **`OK` (bit-exact `x86_64 == AArch64 == WASM32`)**
- WASM32 `600`-tick call loop (`node v22.23.5`): `avg=0.39 us`, `p50=0.14 us`, `p99=2.43 us`, `max=116.35 us`, `over=0`
- Negative checks:
  - WASM32 OOB bounds trap (`arena(70000)` on 1-page `64 KiB` memory): `PASS` (`RuntimeError: memory access out of bounds`)
  - `gs_typed_ir_compiler.elf --check` type mismatch (`let bad: f32 = 42;`): `PASS` (`rc=21`, `E_TYPE_MISMATCH`)
- Scope note: `GS-TIR v1` currently lowers straight-line SSA (`let`/`struct`/`get`/`set`/`select`/SIMD) without loop syntax (`iterate`/`while`), so the full `600`-tick loop + ASCII/RGBA renderer runs on `x86_64 ELF64` (`main.gs`) while the core tick kernel is proven 3-way bit-exact across `x86_64`/`AArch64`/`WASM32`.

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
