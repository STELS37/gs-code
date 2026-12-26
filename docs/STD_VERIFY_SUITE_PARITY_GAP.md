# `std/verify_stdlib_suite.c` Retirement Parity Gap — CLOSED

Status: **CLOSED — `std/verify_stdlib_suite.c` (322,599 B / 7,240 L) retired on `origin/main`.**

## Closure Summary

1. **CLI parity (`--selftest` + `--self-test`)**: `selfhost-pure-gs/src-clusters/std-verify-suite/verify_stdlib_suite_pure_gs.gs` now accepts both `--selftest` and `--self-test` (`eq10_selftest` + `eq11_selftest`), returning `rc=0` with `STDLIB_SUITE_PURE_GS_PASS waves=4/4 sections=185/185 checks=1622/1622` under `env -i` (including from `/tmp`). `--help` returns `rc=0`, `--bogus` fails closed with `rc=2`, usage updated to `[--selftest|--self-test|--help]`.
2. **Deterministic rebuilds & SHA256SUMS refresh**: Rebuilt `wave_a`, `wave_b`, `wave_c`, `wave_d` (incl. `d1..d5`), and `verify_stdlib_suite_pure_gs` 2/2 bit-exact (`det=1`, `zero_libc=1`, `INTERP=0 DYN_SEC=0 NEEDED=0`) under `env -i PATH=/usr/bin:/bin`, refreshed all 5 `SHA256SUMS` files (covering the 10 dedup-updated `.gs` files `a1..a2`, `b1..b5`, `c1..c3`), and verified `21/21` ELFs pass under `env -i`.
3. **Retirement & audit**: Removed `std/verify_stdlib_suite.c` on `origin/main` (zero live code/script callers) and updated `selfhost-pure-gs/src-clusters/std-runtime-audit/STD_AUDIT.tsv` (`verify_stdlib_suite.c` -> `retired_pure_gs`, `legacy_c` count `1 -> 0`).
