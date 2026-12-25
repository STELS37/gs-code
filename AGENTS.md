# AGENTS.md — Pure-GS Zero-Dependency Control Plane (`gs-code`)

If you are a new AI agent connecting to `/srv/projects/gs-code`, read this first. Everything below is verified, zero-dependency, and Direct-to-Main.

## 1. Core Mission & Non-Negotiable Invariants
- **100% Zero External Dependencies** in `selfhost-pure-gs/`, `apps/pure-gs/`, `scripts/{verify-pure-gs-revolution,gs-run,gs-land,gs-self-test,gs-doctor,build-pure-gs}.sh`, and `.githooks/pre-commit`:
  - `0` `.py` / `.pyc` / `.js` / `.mjs` / `.cjs` / `.ts` / `.mcpbackup.*`
  - `0` `awk` / `gawk` / `mawk` / `python` / `python3` / `node` / `perl` / `ruby`
  - `0` `libc` (all ELF64 binaries are static `ET_EXEC` x86_64 with zero `PT_DYNAMIC`/`PT_INTERP`)
  - `0` `/tmp` runtime scratch (isolated inside `.gs-cache/.verify.*`, `.run.*`, `.selftest.*` with `trap` cleanup)
  - `0` polling timers, `0` `/etc/systemd/system/*.service` writes
- **Direct-to-Main**: always verify and land via `sh scripts/gs-land.sh` (repo-local `flock`, 3× rebase/push retry, never touch unrelated dirty files owned by parallel agents).

## 1.5 Universal Platform Law (`NO-PER-PROJECT-KERNELS`) — Read Before Building Anything New
- **NEVER create a new monolithic per-project kernel under `apps/pure-gs/`**. `apps/pure-gs/` is closed to ad-hoc project kernels and holds only the 6 canonical showcase/reference apps (`GS_MANIFEST_ABI_SYNC`).
- **Compose, don't duplicate**: every new project or service MUST compose shared platform primitives and compile as a thin domain handler (`30–150 LOC`) via multi-module `--dep`:
  - **1-command scaffold + build + certify**: `sh scripts/gs-new-service.sh <name> <target-dir>` (uses `--dep src/stdlib/service-kit.gs`, `DET=true`, `ZERO_LIBC=true`, `< 1 s`).
  - **Shared zero-libc subsystems (`selfhost-pure-gs/subsystems/`)**: `aes-gcm`, `sha256-protocol` (SHA-256/HMAC/HKDF), `x25519` (RFC 7748), `base64-url` (RFC 4648), `durable-queue` (idempotent lease/backoff queue), `storage`, `storage-tree`, `utf8`, `unicode`, `binary`, `png`, `keccak`, `mlkem-*`, `mldsa-*`.
  - **Full catalog & ABI guide**: read `docs/UNIVERSAL_GS_PLATFORM.md` before writing any new crypto, queue, HTTP, or service code.

## 2. One-Command Orientation & Verification
Run these in order when starting work:
1. `sh scripts/gs-doctor.sh` — **instant gap finder**: shows toolchain status, all 5 native ELF64 guards, all 6 canonical apps vs newer verified releases in `/tmp/gs-revolution/`, zero-dep compliance, and prioritized `NEXT_ACTION` items.
2. `sh scripts/verify-pure-gs-revolution.sh` — full 5/5 self-hosting fixpoint + 5 native guards + all 6 apps (Self-Healing CAS). Pass `--app <name>` for ~600 ms single-app check.
3. `sh scripts/gs-self-test.sh` — exhaustive **49/49 fail-closed** machine-code test matrix across all 5 native zero-libc control-plane ELF64 binaries (`101..109`, `201..206`, `301..312`, `401..408`, `501..506`).
4. `sh scripts/gs-run.sh --list | --smoke | --bench [N] | <app> [i64_args...]` — zero-dependency runner & benchmark CLI.
5. `sh scripts/gs-land.sh --sync -m "feat(pure-gs): ..."` — auto-ingests strictly newer `SHA256SUMS`-verified compiler stacks and apps (never downgrades `main.gs`), verifies, commits, and pushes to `origin/main`.

## 3. Architecture: 5 Native Zero-Libc Control-Plane Binaries (`selfhost-pure-gs/`)
- `bin/gs_launcher_p2.elf` (`9,776 B`) + `gen/` (`S1–S5` = `226,006 B` on `stack98-rc/gen4`, `5/5` fixpoint).
- `bin/gs_elf64_guard.elf` (`3,504 B`, `12q`, `src/gs-elf64-guard.gs`, codes `201..206`) — validates static zero-libc ELF64 headers/phdrs via 1-fork `od -An -v -tu2 -N236`.
- `bin/gs_system_gate.elf` (`2,944 B`, `10q`, `src/gs-system-gate.gs`, codes `101..109`) — enforces zero forbidden files/interpreters, 5/5 fixpoint, S1–S5 size ceiling/no-regression, app gate.
- `bin/gs_app_policy.elf` (`3,424 B`, `12q`, `src/gs-app-policy.gs`, codes `301..312`) — certifies every app's ABI, ELF size, guard RC, 2× build det, 5× zero + 2× nz runtime det, CAS state, and `env -i PATH=""` isolation.
- `bin/gs_abi_guard.elf` (`3,296 B`, `10q`, `src/gs-abi-guard.gs`, codes `401..408`) — validates `gs_launcher_p2.elf` compiler ABI flags before compiling/executing.
- `bin/gs_cas_guard.elf` (`2,672 B`, `8q`, `src/gs-cas-guard.gs`, `0=KEEP`, `1=EVICT`, codes `501..506`) — computes CAS integrity & LRU eviction decisions inside `prune_cas()`.

## 4. Prioritized Backlog of Gaps (Pick One & Land!)
1. **[DONE][PERF] `slteshka` runtime latency (`~1.35 s/op` -> `~0.61–1.02 ms/op`)**: Previously fixed in `6ef1a8d1` (`1903ms -> 1.12ms/op`, eager ternary recursion) and further optimized with 64-bit `REX.W` bitwise ops (`slt_sub_if` `602 -> 516`, ELF `220,266 -> 214,234 B`, `u32` `0.812 -> 0.606 ms/op`, `953/953` differential parity). Keep monitoring `office-managers-os` (`~2.6–3.8 ms/op`).
2. **[ZERO-DEP] Replace `detect_scalars()` shell regex**: move ABI parameter counting out of `tr | grep -oE` in `verify-pure-gs-revolution.sh` and `gs-run.sh` into a tiny zero-libc Pure-GS or single-pass POSIX parser.
3. **[COMPILER] Promote `stack99-rc` (or newer) once `SHA256SUMS` exists**: `gs-doctor.sh` flags `/tmp/gs-revolution/stack*-rc` candidates. Verify `SHA256SUMS` and `S1–S5 <= 226,006 B`, then run `sh scripts/gs-land.sh --sync`.
4. **[SELF-HOST] Eliminate remaining `od` / `sha256sum` shell helpers**: gradually replace `pack_i64` / `unpack_i64` and `sha256_file` with compiled zero-libc Pure-GS ELF64 utilities.
5. **[TEST] Expand `gs-self-test.sh`**: add corrupt-CAS auto-healing regression test (write bad ELF bytes to a temp `.gs-cache/` entry, confirm `gs_elf64_guard.elf` + verifier emit `cas=HEALED` and restore PASS).
6. **[HYGIENE] Audit legacy repo files outside `selfhost-pure-gs/`**: do not delete active parallel-agent files, only clean confirmed tracked `.mcpbackup.*` if any appear (`git ls-files '*.mcpbackup.*'`).

## 5. Verified Pure-GS Compiler & Runtime Gotchas (Do Not Re-Discover)
- S1 does **not** support `%`, `/`, `&`, `>>` operators, zero-arg `fn f()`, or integer literals `> 2^31 - 1`. Use `+`, `-`, `*`, comparisons, `?:`, `let ... in ...`.
- S5 max scalar parameter count is **`15`** (`--scalars 16` fails `ERR S5`).
- S1 max function count ceiling is **`512`** functions per compilation unit.
- Zero-libc runtime entry stub rejects negative scalar inputs outside safe range (`RC=3`). Keep guard/policy scalar inputs non-negative (e.g. `ordinal_mode=0` for auto `-1`).
- Zero-libc ELF64 binaries perform a single `read(0, buf, N)`. Always feed input via regular file redirection (`< "$file"`), never multi-process pipes (avoids short-read).
- Remote shell tools may strip `${...}` braces in inline strings — always write scripts with file-write tools instead of heredoc brace interpolation.

## 6. Safety Fences (Never Touch)
- Live `/opt/` deployments
- `src/selfhost/sha256.gs`
- `/etc/systemd/system/*.service`
- Active MyVPN production traffic (`ru1`/`ru2`/`de2`)
- `trading-executor-daemon.service`

## 7. Universal GS Platform Directive (`docs/UNIVERSAL_GS_ARCHITECTURE.md`)
- Build complete programs in pure GS by reusing `std/` and `selfhost-pure-gs/subsystems/` — do **not** create disposable one-off micro-kernels when logic belongs in a shared module.
- Canonical zero-libc CLI pipeline (0 Node / Python / awk / perl / ruby):
  - `scripts/gs-selfhost-compile.sh` (canonical `selfhost-pure-gs/gen/` default, `GS_COMPILER_DRIVER_SYNC=PASS`)
  - `scripts/verify-zero-deps.sh` (`GS_VERIFY_ZERO_DEPS_NATIVE=PASS`)
  - `scripts/seal-native-runtime.sh --check` (`GS_SEAL_NATIVE_RUNTIME=PASS`)
  - `integration/native-bench-zero-libc/run.sh` (14/14 pure-GS ELF64 benchmarks, `GS_NATIVE_BENCH_ZERO_LIBC=PASS`)
  - `scripts/gs-doctor.sh` (`GS_DOCTOR_GATE_RC=0`, `GS_SEAL_AND_ZERO_DEPS_NATIVE=PASS`)
  - `scripts/gs-selfhost-bootstrap.sh` (`5/5` bit-exact fixpoint), `scripts/gs-self-test.sh` (`1270/1270`), `parity-3775` harness.

