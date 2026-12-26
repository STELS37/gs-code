# Legacy `.c` Audit & Decomposition Plan (`de3:/srv/projects/gs-code/std/`)

Date: 2026-12-26
Scope: The last 2 legacy `.c` files discovered in `std/` by `GS-CODE-STD-AND-RUNTIME-AUDIT-GATE`.

## 1. Retired: `std/probe_proc.c` -> Pure-GS `std/probe_proc.{gs,elf}`

- **Previous legacy C artifact**: `std/probe_proc.c` (`6,135 B`), `std/probe_proc.elf` (`8,672 B`).
- **Repo references**: `0` references across `scripts/`, `Makefile`, `test/`, `std/`, `.githooks/`, `.github/` (not in `std/SHA256SUMS`).
- **Syscalls used (11 Linux x86-64)**: `read(0)`, `write(1)`, `close(3)`, `dup2(33)`, `nanosleep(35)`, `fork(57)`, `execve(59)`, `wait4(61)`, `kill(62)`, `exit_group(231)`, `pipe2(293)`. All 11 are supported natively in pure-GS (`gs_driver_p3.c`: `EF_TIME` / `EF_PROC`).
- **Pure-GS replacement**:
  - `std/probe_proc.gs` (`11,171 B`, SHA-256 `9fb57e85b2b8da8824cd6435922ea56e8f882a26f1bf54736e2be02b9d18f255`)
  - `std/probe_proc.elf` (`19,181 B`, SHA-256 `a0a5cc73ad0545fca136ed29545a51bda2439bcef3e00b70341f6b18e432a95f`)
  - Compile flags: `gs_driver_p3.elf --det-compile std/probe_proc.gs <out> --cli --no-isolate --regions 1 --scalars 0`
  - Determinism: 2x compile identical SHA-256 (`DET=true`)
  - Hygiene: `INTERP=0`, `DYN_SEC=0`, `NEEDED=0` (`zero_libc=1`)
  - Parity: `env -i PATH="" ./std/probe_proc.elf` -> `PROBE_PROC=PASS checks=4/4` (`RC=0`), exact stdout/stderr match against legacy C baseline.
- **Status**: `std/probe_proc.c` removed. `std-runtime-audit/STD_AUDIT.tsv` and `std_runtime_audit_gate.{gs,elf}` updated to `std_files=242 std_gs=234 std_legacy_c=1 std_js_mjs=0 std_bak=0`.

## 2. Remaining Blocker: `std/verify_stdlib_suite.c` (`322,599 B`)

- **Metrics**: `322,599 B`, `7,240` lines, `2` `#include`s, `4` syscall sites, `248` functions, `364` section headers (covering `1` through `185. std/gpt_hdr_check.gs`), `1,623` `check(` calls (`1,622/1,622` assertions in default suite, plus `run_selftest` at line `4707` and `main_entry` at line `7211`).
- **Active CI / hook references**:
  - `.githooks/pre-commit:307-308`: `env -i PATH="" "$ROOT/std/verify_stdlib_suite.elf"`
  - `.github/workflows/ci.yml:164`: `run: env -i PATH="" ./std/verify_stdlib_suite.elf`
  - `benchmarks/agentic-arena/SCORECARD_820.md:8`: `STDLIB_SUITE_DEFAULT 1622/1622` (`RC=0`)
  - `docs/PURE_GS_LINEAR_INTS_GUIDE.md:45`: `1622/1622`
  - `test/zero-libc-core-suites/ZERO_LIBC_AUDIT_REPORT.md:28`: lists `std/verify_stdlib_suite.c` (`322,599 B`)
- **Decomposition plan (pure-GS modular replacement, zero new `.c`)**:
  1. **Wave A — Core text/format & crypto primitives** (sections `1..25`: `fmt`, `regex`, `tls13`/SHA-256/HMAC/HKDF, `url`, `json`, `http1`, `utf8`, `base64`, `cli`, `path`, `csv`, `hex`, `time`, `ip`, `semver`, `uuid`, `kv`, `glob`, `ini`, `crc32c`, `varint`, `toml_lite`, `xml_tok`, `base32`, `tar`). Compile into standalone `verify_stdlib_w_a.elf` with exact assertion count parity.
  2. **Wave B — Binary/wire/codec & AEAD** (`hkdf`, `uri`, `cbor`, `msgpack`, `sha512`, `poly1305`, `bencode`, `chacha20_poly1305`, and subsequent codec sections through ~`90`).
  3. **Wave C — Mid-range stdlib suites** (sections ~`91..140`) partitioned into ~50-section pure-GS driver binaries to stay well under `FN_MAX=1024` and keep `--det-compile` fast.
  4. **Wave D — Tail stdlib suites & `gpt_hdr_check.gs`** (sections ~`141..185`).
  5. **Supreme Harness Cutover**: Add pure-GS `verify_stdlib_suite.gs` supervisor using `fork+execve(envp=[NULL])+wait4` (same pattern as `src_mjs_supreme_gate.elf`) to execute Waves A–D, assert total `1,622/1,622` checks pass, swap `std/verify_stdlib_suite.elf` in `.githooks/pre-commit` & `.github/workflows/ci.yml`, then retire `std/verify_stdlib_suite.c`.
