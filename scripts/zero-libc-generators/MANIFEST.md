# GS Code — Zero-Libc Core Script Generators

Standalone static zero-libc x86-64 ELF64 replacements in `scripts/zero-libc-generators/` (links `/srv/projects/gs-code/selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena,json,crypto}.s` via `ld -static --no-dynamic-linker -s -nostdlib -e _start`).

- **`gs_audit_zero_deps.elf`** — replaces `scripts/audit-zero-deps.mjs` (`[--root <dir>]`, `--check-elf64`, `--sha256`); wired into `scripts/gs-doctor.sh`.
- **`gs_verify_zero_deps.elf`** — replaces `scripts/verify-zero-deps.mjs` (`[--root <dir>]`, `--check-elf64`, `--sha256`); wired into `package.json` (`zero-deps:check`) and `scripts/gs-doctor.sh`.
- **`gs_verify_release_gate.elf`** — replaces pure-logic release-gate & generated-doc drift checks from `scripts/verify-zero-dependency-pipeline.mjs` and `scripts/generate-docs.mjs` (`[--root <dir>]`, `--check-elf64`, `--sha256`); wired into `scripts/gs-doctor.sh`.
- **`gs_verify_selfhost_smoke.elf`** — replaces `scripts/verify-selfhost-merged-smoke.mjs` (`[--root <dir>] [--gen-dir <dir>]`, `--check-elf64`, `--sha256`), running S1+S2 directly via `pipe2`/`fork`/`execve`/`wait4` with empty `envp`; wired into `scripts/gs-doctor.sh` (`GS_SELFHOST_SMOKE_BIN=PASS`, full run with `GS_RUN_SMOKE=1`).
- **`gs_verify_unicode_nfc.elf`** — read-only UCD 17.0.0 NFC table integrity validator for `scripts/generate-unicode-nfc.mjs` (`[--root <dir>]`, `--check-elf64`, `--sha256`); wired into `scripts/gs-doctor.sh`.
- **`gs_pure_compile.elf`** — replaces `scripts/pure-gs-compile.mjs` (`<source.gs|-> --entry <fn> [--out <file.elf>] [--compiler <elf>]`, `--check-elf64`, `--sha256`), running 2x deterministic compilation via `src/generated/gs-native-linux.elf` with empty `envp`; wired into `scripts/gs-doctor.sh` (`GS_PURE_COMPILE_BIN=PASS`).
- **`gs_audit_all_bins.elf`** — recursive zero-libc ELF64 auditor across `src/generated`, `selfhost-pure-gs/bin`, and `scripts/zero-libc-generators` (`[--root <dir>]`, `--dir <dir> ...`, `--check-elf64`, `--sha256`); wired into `scripts/gs-doctor.sh` (`GS_ALL_BINS_AUDIT=PASS`).
- **`gs_verify_all_sha256sums.elf`** — recursive zero-libc `SHA256SUMS` manifest verifier (`[--root <dir>]`, `--dir <dir> ...`, `--check-elf64`, `--sha256`); eliminates coreutils `sha256sum` for manifest validation.
- Invariants: `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`, zero `.js`/`.mjs`/`.py`/`.mcpbackup` files in this directory.
- Rebuild & verify: `sh scripts/zero-libc-generators/build_and_test.sh`.
