# STD Verify Suite Pure-GS Parity Gap (`GS-MASTER-RETIRE-STD-VERIFY-SUITE-C`)

Status: **BLOCKED — `std/verify_stdlib_suite.c` retained untouched on `origin/main`.**
Date: 2026-12-26 (`de3:/srv/projects/gs-code`)

## Summary

All 21 pure-GS files under `selfhost-pure-gs/src-clusters/std-verify-suite/` build deterministically (`det=1`, 2/2 identical SHA-256 under `env -i` with `selfhost-pure-gs/bin/gs_driver_p3.elf`) and verify 185/185 sections and 1,622/1,622 checks (matching the 1,622 `check()` calls in `std/verify_stdlib_suite.c`). However, retirement is withheld due to the following exact parity and integrity gaps:

## Gap 1 — CLI Contract & Output Format Divergence

| Invocation (`env -i`) | `std/verify_stdlib_suite.elf` (C) | `verify_stdlib_suite_pure_gs.elf` | Parity |
|---|---|---|---|
| (no args) | `rc=0`, `STDLIB_SUITE_DEFAULT 1622/1622` | `rc=0`, 21-line wave log ending `STDLIB_SUITE_PURE_GS_PASS waves=4/4 sections=185/185 checks=1622/1622` | count OK, stdout differs |
| `--selftest` | `rc=0`, `STDLIB_SUITE_PASS 1622/1622` | **`rc=2`**, `USAGE: verify_stdlib_suite_pure_gs [--self-test|--help]` | **FAIL** |
| `--self-test` | `rc=0`, `STDLIB_SUITE_DEFAULT 1622/1622` | `rc=0`, 21-line wave log ending `STDLIB_SUITE_PURE_GS_PASS ...` | count OK, stdout differs |
| `--help` | `rc=0`, `STDLIB_SUITE_DEFAULT 1622/1622` | `rc=0`, `USAGE: verify_stdlib_suite_pure_gs [--self-test|--help]` | intentional usage |
| `--bogus` / `a b` | `rc=0`, `STDLIB_SUITE_DEFAULT 1622/1622` | `rc=2`, `USAGE: verify_stdlib_suite_pure_gs [--self-test|--help]` | stricter fail-closed |

Fix required: add `--selftest` alias in `verify_stdlib_suite_pure_gs.gs` (and decide whether exact single-line stdout parity is required).

## Gap 2 — Stale `SHA256SUMS` & Derived `.elf` Drift After Dedup Commits

Commits `f284981a6` and `66c8c0764` modified wave `.gs` files without rebuilding `.elf` binaries or regenerating `SHA256SUMS`:

- `sha256sum -c SHA256SUMS` **FAILED** on 10 `.gs` files:
  - `wave_a`: `verify_stdlib_wave_a1.gs`, `verify_stdlib_wave_a2.gs`
  - `wave_b`: `verify_stdlib_wave_b1.gs`..`verify_stdlib_wave_b5.gs`
  - `wave_c`: `verify_stdlib_wave_c1.gs`..`verify_stdlib_wave_c3.gs`
- Fresh `env -i` builds of `wave_d1..d5` are deterministic (`det=1`) but differ from the on-disk `.elf` binaries (`eq_disk=0`) due to imported `std/` module updates.
- All 10 edited `.gs` files (`a1, a2, b1..b5, c1..c3`) recompile cleanly (`det=1`) and pass all checks under `env -i` (tested individually).

## Gap 3 — Verified Callers & Negative Checks

- External `origin/main` references to `verify_stdlib_suite`: `docs/PURE_GS_LINEAR_INTS_GUIDE.md:45` (`std/verify_stdlib_suite.elf`) and `selfhost-pure-gs/src-clusters/std-runtime-audit/STD_AUDIT.tsv:227-228` (`verify_stdlib_suite.c`, `verify_stdlib_suite.elf`). Zero live script/code callers broken.
- Supervisor runs cleanly from `/tmp` (`FROM_TMP_RC=0`, hardcoded repo paths).
- Negative/tamper check on `wave_a1`: flipping `std_fmt_hex_nibble(0) == 48` to `49` fails closed (`rc=1`, `STDLIB_WAVE_A1_FAIL`); `--bogus` returns `rc=2`.

## Next Step to Retire `std/verify_stdlib_suite.c`

1. Support `--selftest` (no hyphen) in `verify_stdlib_suite_pure_gs.gs`.
2. Rebuild all wave `.elf` binaries + `verify_stdlib_suite_pure_gs.elf` via `build.sh` and refresh all 5 `SHA256SUMS`.
3. Re-run `env -i` differential matrix (including `d1..d5` fresh builds) and tamper check; then delete `std/verify_stdlib_suite.c` and update `selfhost-pure-gs/src-clusters/std-runtime-audit/STD_AUDIT.tsv`.
