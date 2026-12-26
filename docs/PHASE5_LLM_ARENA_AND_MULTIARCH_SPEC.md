# Phase 5: Live LLM Arena & Multi-Arch Specification

## 1. Objective & Entry Criteria

Phase 0 reduced committed derived `.elf` bloat below the 50 MB gate (`46.46 MB`, single trusted bootstrap seed `bootstrap/gs-seed.x86_64.elf`). Phase 5 delivers two strategic capabilities without breaking the Phase 0 Moratorium or C-freeze:

1. **Live Blind LLM Arena (`50+` tasks)**: empirical A/B measurement comparing pure-GS against Python, Rust, and Go across 3–4 unmodified frontier models.
2. **Multi-Arch Target ABI Contract (`aarch64-linux`, `wasm32-wasi`)**: canonical pure-GS ABI specification (`std/target_abi.gs`) verified deterministically with zero-libc constraints and fail-closed validation.

## 2. Live Blind LLM Arena Specification

### 2.1 Models & Fairness Rules
- Evaluate **3–4 unmodified frontier LLMs** (temperature fixed per runner config, identical system token budget, no fine-tuning or repo-specific adapters).
- **Blind A/B protocol**: randomize task order, language label presentation, and evaluation seed. Reviewers and automated scorers receive anonymized bundle hashes only.
- **No external network / clean environment**: generated GS binaries run strictly under `env={"PATH": ""}` with zero dynamic dependencies (`INTERP=0`, `DYN_SEC=0`, `NEEDED=0`).
- **Timeouts & resource caps**: identical per-task wall-clock deadline, memory ceiling, and retry cap across all four languages.

### 2.2 Task Corpus (`50+` tasks across 5 domains)
| Domain | Task Count | Focus Areas |
| :--- | :---: | :--- |
| Binary & Protocol Framing | 12 | Length-prefixed frames, header checks, varint, endianness, fail-closed truncation |
| Schema & Config Validation | 12 | INI/JSON/YAML/TOML/ENV bounds, duplicate keys, depth limits, required fields |
| Crypto, Hashing & Integrity | 10 | Digest checks, constant-time compare, nonce/MAC validation, SHA-256 receipts |
| Deterministic Data Pipelines | 10 | Sorting, filtering, aggregation, numeric overflow guards, canonical output |
| State Machines & ABI Contracts | 10 | Transition guards, error-code contracts, multi-arch descriptor validation |

Total: **54 tasks** (exceeding the `50+` target). Every task includes a canonical specification, positive fixtures, and fail-closed negative/tamper fixtures.

### 2.3 Primary Metrics
1. **`pass@1`**: fraction of tasks passing all positive + negative + fail-closed checks on the first unmodified generation attempt.
2. **Token Efficiency**: median and p95 total output tokens per passing task (`tokens_gs / tokens_baseline` vs Python, Rust, Go).
3. **Defect Rate**: fraction of generated solutions failing bounds checks, returning non-zero on valid inputs, accepting tampered inputs, or exhibiting non-deterministic output.
4. **Deterministic Replay**: exact byte-for-byte SHA-256 reproducibility across two independent clean builds (`DET=true`) and repeated executions on identical inputs.

### 2.4 Statistical & Acceptance Rules
- Minimum sample: `54 tasks × 4 languages × 3 models = 648` single-shot runs per arena wave.
- Report Wilson 95% confidence intervals for `pass@1` and defect rate; paired bootstrap for token-efficiency ratios.
- Any task exhibiting nondeterministic build output or missing fail-closed error handling counts as a hard defect regardless of functional pass.
- No `.elf` binaries produced during arena runs may be committed to Git; all build outputs live in `/tmp/` and are removed in `finally:` cleanup.

## 3. Multi-Arch Target ABI Roadmap (`x86_64-linux`, `aarch64-linux`, `wasm32-wasi`)

### 3.1 Canonical Target Matrix (Implemented in `std/target_abi.gs`)
| Target ID | Triple | Ptr Width (bits) | Endianness | Syscall / Host Convention | Stack Align (B) | Hardware Reg Args | GS ABI v1 Cap | ELF `e_machine` | Page Size (B) |
| :---: | :--- | :---: | :---: | :--- | :---: | :---: | :---: | :---: | :---: |
| `1` | `x86_64-linux` | `64` | `1` (LE) | `1` (`SYSV_SYSCALL_RAX`) | `16` | `6` | `6` | `62` (`EM_X86_64`) | `4096` |
| `2` | `aarch64-linux` | `64` | `1` (LE) | `2` (`AAPCS64_SVC_X8`) | `16` | `8` | `6` | `183` (`EM_AARCH64`) | `4096` |
| `3` | `wasm32-wasi` | `32` | `1` (LE) | `3` (`WASI_PREVIEW1_IMPORT`) | `8` | `0` (stack/locals) | `6` | `0` (WASM binary) | `65536` |

### 3.2 `aarch64-linux` Roadmap
1. **Stage A (Contract — Done)**: define ABI constants, page size, alignment, syscall convention, and fail-closed validation in `std/target_abi.gs`.
2. **Stage B (Emitter Backend)**: lower pure-GS scalar IR to AArch64 instructions using `x0..x5` for GS ABI v1 arguments (`x6..x7` reserved), `x8` syscall number, `svc #0`, 16-byte `sp` alignment, and static `ELF64` header with `e_machine = 183`.
3. **Stage C (Parity & Verification)**: cross-compile core `std/` suite to `/tmp/`, verify zero-libc (`INTERP=0 DYN_SEC=0 NEEDED=0`), deterministic double-build SHA-256 (`DET=true`), and execute under QEMU user-mode or native ARM64 host.

### 3.3 `wasm32-wasi` Roadmap
1. **Stage A (Contract — Done)**: define ILP32 pointer width, 64 KiB linear memory page size, 8-byte alignment, and WASI preview1 host-import convention in `std/target_abi.gs`.
2. **Stage B (WASM Binary Emitter)**: emit deterministic WASM v1 module sections (`type`, `import`, `function`, `memory`, `export`, `code`) mapping pure-GS 64-bit scalars to `i64`, pointers/offsets to `i32`, and I/O exclusively to `wasi_snapshot_preview1`.
3. **Stage C (Sandbox Parity)**: run compiled modules under Wasmtime/Wasmer with zero filesystem/network capabilities by default and verify bit-exact result parity against `x86_64-linux`.

## 4. Verification & Moratorium Compliance
- Pure-GS contract: `std/target_abi.gs` (`0` duplicate function names across all `std/*.gs`, `<= 6` args per function).
- Test harness: `scripts/test-phase5-target-abi.py` (compiles into `/tmp/` with `finally:` cleanup, verifies `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`, runs positive + fail-closed negative tests under `env={"PATH": ""}`).
- Moratorium gate: `sh scripts/check-phase0-moratorium.sh` must emit `PHASE0_MORATORIUM_OK` with `0` derived `.elf` files committed.
