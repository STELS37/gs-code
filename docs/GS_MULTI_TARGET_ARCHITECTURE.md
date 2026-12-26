# GS Multi-Target Architecture (Pillar 4)

Single-source cross-platform compilation and fail-closed capability gating in `gs-code`, routed through `scripts/gs-multi-target-router.py` against `ci/platform-capabilities.json`.

## 1. Unified Capability Router

`scripts/gs-multi-target-router.py` accepts `--target x86_64-linux|aarch64-linux|wasm32`, `--require-cap <cap>` (repeatable), and auto-detects effect tokens from the `.gs` source. Before invoking any backend, it validates the request against `ci/platform-capabilities.json` and fails closed with exit code `3` and an explicit reason whenever a target or capability is `planned` or unsupported.

Backends:
- `x86_64-linux-elf64` -> `scripts/gs-selfhost-compile.sh` (zero-libc native ELF64; live `gs_driver_p3.elf` `dd7b224a...` & `native-record-emitter-linux.elf` `6d7918c6...`).
- `aarch64-linux-elf64` -> `scripts/gs-target-emit.py` / `scripts/gs_mini_lower.py` (standalone zero-libc ARMv8-A A64 ELF64, verified on `qemu-aarch64 10.0.13`).
- `wasm32-mvp` -> `scripts/gs-target-emit.py` / `scripts/gs_mini_lower.py` (WebAssembly binary, verified on `Node.js v22.23.5`).

## 2. Honest Capability Matrix

| Capability | `x86_64-linux-elf64` | `aarch64-linux-elf64` | `wasm32-mvp` | Windows / macOS / Android / iOS |
|---|---|---|---|---|
| Pure scalar compute (`kv_fnv_core`, `game_tick_crc_core`) | `supported` (native) | `supported` (`qemu-aarch64`) | `supported` (`Node.js`) | `planned` |
| `linear_memory` (64 KiB, fail-closed OOB) | `partial` (region-buffer ABI) | `supported` (exit `139` on OOB) | `supported` (trap rc `1` on OOB) | `planned` |
| `io_framed` (`GSF1` -> `GSR1`) | `partial` (Frame-ABI v1) | `supported` (`5/5` exact) | `supported` (`5/5` exact) | `planned` |
| `network` / `audio` / `graphics` | `partial` / `planned` / `partial` | `planned` (fail-closed `rc=3`) | `planned` (fail-closed `rc=3`) | `planned` |

`scripts/gs_typed_ir.py` honestly declares `x86_64-linux-elf64` as compute-only in the mini-backend and rejects `mem_linear`/`io_read`/`io_write` until unified lowering covers native `x86_64`.

## 3. Wire Formats

- **`GSF1` request frame:** `magic="GSF1"` (`0x31465347`, 4 B LE) + `payload_len` (`u32` LE, `<= 504`) + `payload[payload_len]`. Bad magic, short header (`< 8 B`), truncation, or `payload_len > 504` fail closed with `rc=3` and empty stdout.
- **`GSR1` response frame:** `magic="GSR1"` (4 B) + `payload_len` (`u32` LE) + `fnv1a_64(payload)` (`u64` LE) = `16 B` total.
- **`GSC1` game checkpoint frame:** `magic="GSC1"` (4 B) + `version=1` (`u32` LE) + `tick` (`u32` LE) + `state_hash` (`u32` LE) + `fnv1a_64(header[0:16])` (`u64` LE) = `24 B` total. Any magic/version/length/CRC mismatch is rejected fail-closed.

## 4. Verified Benchmark & Exam Numbers (`origin/main`)

| Exam / Commit | Result | Key Metrics |
|---|---|---|
| `verify-multi-target-router-exam` (`de66db533219`) | `PASS` | `kv_fnv_core.gs`, `x86_64==wasm32` `4/4` exact (`sample=3538031075`), `aarch64` `exit_u8=227`, `det=2/2` each, `fail_closed=5/5` |
| `verify-multi-target-linear-mem-io-exam` (`95a50bf30afb`) | `PASS` | `gsf1_fnv_frame.gs`, `5/5` `GSR1` exact (`0..504 B`), `4/4` bad frames `rc=3`, OOB traps (`a64=139`, `wasm=1`), `det=2/2` |
| `verify-multi-target-game-1200-exam` (`640436f428e5`) | `PASS` | `game_tick_crc_core.gs`, `1,200` ticks, `6/6` checkpoints exact, `final_hash=1093765269`, `x86_64` `805.03 ms` (`p50=0.3816 ms`), `wasm32` `1.61 ms` (`p50=0.000301 ms`), `aarch64` `exit_u8=149`, `det=2/2` |
| `verify-multi-target-game-replay-bench` (`348267a6101f`) | `PASS` | `GSC1` tick-600 checkpoint (`h=3265276666`) `x86_64 -> wasm32 & aarch64` exact `1093765269`, `bad_checkpoints=4/4`; persistent `1,200` ticks: `x86_64_cold=1084.95 ms`, `x86_64_persistent=10.487 ms` (`103.5x`), `aarch64_qemu=9.565 ms`, `wasm32=0.938 ms` |

Run all four exams plus capability/passport checks with:

```bash
python3 integration/cross-platform-suite/cross_platform_suite_gate.elf
```
