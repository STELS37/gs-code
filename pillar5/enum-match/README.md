# Pillar 5 Enum & Exhaustive Match Compile-Time Verifier

Pure-GS zero-libc ELF64 verifier implementing compile-time exhaustiveness, duplicate-arm, out-of-range variant, unreachable-wildcard checks, and `+0 B` lowered `int` dispatch parity per `docs/PILLAR5_ZERO_MD_SPEC.md`.

## Files
- `enum_match_verifier.gs` — Pure-GS source (no JS/MJS, no C, no libc).
- `enum_match_verifier.elf` — Deterministic static zero-libc ELF64 (`INTERP=0 DYN_SEC=0 NEEDED=0`).
- `region_manual_int.gs` — Hand-written integer baseline for `+0 B` lowering parity check.
- `region_enum_lowered.gs` — Lowered `enum Region` + `enum Transport` witness (must produce byte-exact identical ELF64 vs `region_manual_int.gs`).
- `SHA256SUMS` — Checksums for all artifacts in this directory.

## Scalar ABI (8 uint32/int64 little-endian words on stdin -> 1 int64 on stdout)
`(mode, n_variants, covered_mask, dup_mask, oob_mask, has_wildcard, tag, default_val)`
- Supports enums with `1..30` variants (`0..29`) packed into a 30-bit sign-safe bitmask (`< 2^30`).
- `mode=0`: exhaustive embedded selftest (`0 = PASS`, `10 = ERR_SELFTEST_FAIL`)
- `mode=1`: full compile-time exhaustiveness check (`0, 20..24`)
- `mode=2`: missing variant bitmask (`0` if covered or wildcard present)
- `mode=3`: enum variant tag bounds check (`0` or `23`)
- `mode=4`: `+0 B` lowered `Region{RU=0,EU=1,US=2}` -> `int` priority code
- `mode=5`: `+0 B` lowered `Transport{Direct=0,Relay=1,Quic=2,Bypass=3}` -> `int` score
- `mode=6`: `+0 B` lowered exhaustive match with wildcard `default_val`
- `mode=7`: count of missing variants (`0` if wildcard present)

## Exact Error Codes
- `0`  = `PASS` / `EXHAUSTIVE`
- `10` = `ERR_SELFTEST_FAIL`
- `20` = `ERR_INVALID_ENUM`
- `21` = `ERR_NON_EXHAUSTIVE_MATCH`
- `22` = `ERR_DUPLICATE_MATCH_ARM`
- `23` = `ERR_OUT_OF_RANGE_VARIANT`
- `24` = `ERR_UNREACHABLE_WILDCARD`

## Build
```sh
/srv/projects/gs-code/scripts/gs-build.sh \
  pillar5/enum-match/enum_match_verifier.gs \
  pillar5/enum-match/enum_match_verifier.elf \
  --ordinal -1 --regions 0 --scalars 8 --scalar-result
```
