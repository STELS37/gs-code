# Phase 5 Multi-Arch Emitter Closeout

Summary of the pure-GS multi-arch target pipeline (`std/target_abi.gs` -> `std/target_header.gs` -> `std/target_layout.gs`) and its minimal CLI wrapper (`scripts/gs-target-emit.py`). All compiled binaries and emitted sample images are generated strictly under `/tmp/` and cleaned up in `finally:`; zero derived `.elf` files are staged or committed to Git.

## Modules & Verified Landings (`origin/main`)

| Module | Commit SHA | Purpose | Functions / Arity | Test Suite |
| :--- | :--- | :--- | :--- | :--- |
| `std/target_abi.gs` | `f771e5f1512fbfcdb69e76e990780e5b78a9d6fd` | Target descriptors, pointer width, endianness, syscall conv, alignment, GS ABI v1 arg cap (`6`) | `14` fns, `max_args=6`, `CROSS_STD_DUPS=0` | `scripts/test-phase5-target-abi.py` — `89/89 PASS` |
| `std/target_header.gs` | `de1e2d34f6e587f7b4b6cb0bb70885c79ef4e1e4` | ELF64 & WASM32 header fields, magic/class/machine/sizes, zero-libc invariant, ABI round-trip | `18` fns, `max_args=6`, `CROSS_STD_DUPS=0` | `scripts/test-phase5-target-header.py` — `160/160 PASS` (`ROUNDTRIP_TARGET_ABI=PASS`) |
| `std/target_layout.gs` | `7a4a7ec4b7f3f20bec623583dbe7e12ab3cf7393` | ELF64 `PT_LOAD` alignment/congruence/overlap & WASM32 ULEB128/section sizing, chain round-trip | `24` fns, `max_args=6`, `CROSS_STD_DUPS=0`, `DIV_MOD_OPS=0` | `scripts/test-phase5-target-layout.py` — `161/161 PASS` (`ROUNDTRIP_CHAIN=PASS`) |
| `scripts/gs-target-emit.py` | this closeout | Fail-closed CLI wrapper orchestrating all 3 modules into `/tmp/` (`x86_64-linux-elf64`, `aarch64-linux-elf64`, `wasm32-mvp`) | `+x`, `--target`, `--out-dir` (`/tmp/` only), `--json`, `--self-test` | `28/28 PASS` (`TMP_LEFT=0`) |

## Test Totals & Invariants

- **Combined verification:** `89 + 160 + 161 + 28 = 438` assertions passing (`0` failures).
- **Layout arithmetic invariant:** `DIV_MOD_OPS=0` in `std/target_layout.gs` (no `/` or `%` integer operators).
- **Determinism:** `DET=true` across repeated compiles and repeated sample image emissions for all 3 targets.
- **Zero-libc:** `INTERP=0 DYN_SEC=0 NEEDED=0` on all 3 compiled `.elf` modules.
- **Phase 0 Moratorium & Git hygiene:** `ELF_STAGED=0`, `PHASE0_MORATORIUM_OK`, `C-FREEZE` preserved (`0` new `.c` files), `0` `.bak*`/`.mcpbackup*` files, `TMP_LEFT=0`.
- **CI wiring:** `scripts/gs-target-emit.py --self-test` wired into `scripts/gs-test-all.sh`.

## Supported Targets

1. `x86_64-linux-elf64` (`target_id=1`, ELF64, `EM_X86_64=62`, `page=4096`, `align=16`)
2. `aarch64-linux-elf64` (`target_id=2`, ELF64, `EM_AARCH64=183`, `page=4096`, `align=16`)
3. `wasm32-mvp` (`target_id=3`, WASM32, `magic=0x6d736100`, `page=65536`, `align=8`)
