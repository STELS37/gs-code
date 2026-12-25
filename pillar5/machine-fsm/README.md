# Pillar 5 Machine/Protocol FSM Compile-Time Verifier

Pure-GS zero-libc ELF64 verifier implementing compile-time reachability, deadlock, livelock, terminal-outgoing, and transition-guard checks per `docs/PILLAR5_ZERO_MD_SPEC.md`.

## Files
- `machine_protocol_fsm_verifier.gs` — Pure-GS source (no JS/MJS, no C, no libc).
- `machine_protocol_fsm_verifier.elf` — Deterministic static zero-libc ELF64 (`INTERP=0 DYN_SEC=0 NEEDED=0`).
- `SHA256SUMS` — Checksums for all artifacts in this directory.

## Scalar ABI (8 uint32/int64 little-endian words on stdin -> 1 int64 on stdout)
`(mode, adj_lo, adj_hi, init_m, term_m, n, from_s, to_s)`
- Supports up to 7 states (`0..6`) packed into two 31-bit sign-safe adjacency words:
  - `adj_lo`: rows `0..3` (bits `0..27`, `< 2^28`)
  - `adj_hi`: rows `4..6` (bits `0..20`, `< 2^21`)
  - `edge(u -> v)` iff bit `(u % 4) * 7 + v` is set in `adj_lo` (`u < 4`) or `adj_hi` (`u >= 4`).
- `mode=0`: exhaustive embedded selftest (`0 = PASS`, `10 = ERR_SELFTEST_FAIL`)
- `mode=1`: full compile-time FSM check (`0, 11..15`)
- `mode=2`: single transition step check, `guard_ok=1` (`0, 11, 16, 17`)
- `mode=3`: forward reachability bitmask from `init_m`
- `mode=4`: reverse reachability bitmask to `term_m`
- `mode=5`: non-terminal deadlock state bitmask
- `mode=6`: single transition step check, `guard_ok=0` (`11, 16, 17`)

## Exact Error Codes
- `0`  = `PASS` / `ALLOWED`
- `10` = `ERR_SELFTEST_FAIL`
- `11` = `ERR_INVALID_MASK`
- `12` = `ERR_UNREACHABLE`
- `13` = `ERR_DEADLOCK`
- `14` = `ERR_LIVELOCK`
- `15` = `ERR_TERM_HAS_OUT`
- `16` = `ERR_ILLEGAL_TRANSITION` (`VIOLATION machine:<name> edge=<from>-><to>`)
- `17` = `ERR_UNKNOWN_STATE`

Negative signed scalars and values `>= 2^32` fail closed in the zero-libc runtime with exit code `3`.

## Build
```sh
/srv/projects/gs-code/scripts/gs-build.sh \
  pillar5/machine-fsm/machine_protocol_fsm_verifier.gs \
  pillar5/machine-fsm/machine_protocol_fsm_verifier.elf \
  --ordinal -1 --regions 0 --scalars 8 --scalar-result
```
