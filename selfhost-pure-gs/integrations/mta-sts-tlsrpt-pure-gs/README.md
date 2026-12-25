# mta-sts-tlsrpt-pure-gs

Standalone deterministic Pure-GS zero-libc subsystem implementing an RFC 8461 MTA-STS policy parser/validator (with strict case-insensitive single-label wildcard MX host matching) and an RFC 8460 SMTP TLS Reporting (`TLS-RPT`) JSON summary and failure-details verifier.

No `std/` files, `src/selfhost/`, or existing `.sh`/`.py`/`.mjs`/`.c` files are modified. Built with strict single-use linear `s:ints` (no recursion, no linear binding reuse).

## Files

- `mta_sts_tlsrpt_pure_gs_gate.gs` — Pure-GS parser, MX matcher, TLS-RPT verifier, and 42-check deterministic gate.
- `mta_sts_tlsrpt_pure_gs_gate.elf` — Compiled deterministic zero-libc ELF64 binary.
- `SHA256SUMS` — SHA-256 checksums for `README.md`, `mta_sts_tlsrpt_pure_gs_gate.elf`, and `mta_sts_tlsrpt_pure_gs_gate.gs`.

## Build

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/mta-sts-tlsrpt-pure-gs/mta_sts_tlsrpt_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/mta-sts-tlsrpt-pure-gs/mta_sts_tlsrpt_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Verification Summary

- **ELF64 size:** `61434` bytes
- **ELF64 SHA-256:** `c6f2e22bad71605f17740a1bf1c9150a225002f9ae41729cbaab1825cef8a116`
- **Determinism:** `DET=true` (identical SHA-256 across 2 independent compilations)
- **Zero-libc:** `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- **Runtime environment:** `env -i PATH=""`
- **Checks:** `42/42 PASS` (`20` positive/MX-match/TLS-RPT + `22` fail-closed guards), `FAILS: []`
- **2-run output parity:** `OUT_SIZE=32768`, `OUT1=OUT2=f7d4cdefb05722b05362e64355cb84a277b3d5bc1e4fa20099232668216aa43c`
- **Summary word tuple:** `(1, 42, 42, 0, 1, 1, 1, 1297367379)` (`magic = 0x4D544153 = "MTAS"`)

## Coverage

- **MTA-STS (RFC 8461):**
  - Strict `key: value` line parsing with LF/CRLF handling.
  - Rejects NUL bytes, bare `\r`, trailing garbage, syntax errors, and duplicate `version`, `mode`, or `max_age`.
  - Validates `version: STSv1`, `mode: enforce|testing|none`, and `max_age` bounds (`0..31557600`).
  - Validates `mx` patterns (only leading `*.` with at least 2 labels allowed) and performs strict case-insensitive single-label wildcard MX host matching.
- **TLS-RPT (RFC 8460):**
  - Parses `date-range`, `policy-type` (`tlsa`, `sts`, `no-policy-found`), `successful-session-count`, `failed-session-count`, and `failure-details` (`result-type`, counts).
  - Rejects negative counts and counter overflow (`> 1000000000`), invalid `policy-type`, malformed `failure-details`, and invalid `date-range`.

## Region ABI (`8192` `i32` words / `32768` bytes LE)

- `s[0..511]`: input policy/report bytes (1 byte per `i32` word, masked `& 255`); host string placed at `s[400..]` during MX match checks.
- `s[1024..1063]`: parser/validator state and error code (`s[1024]`: `0`=OK, `1`=NUL/bare CR, `2`=syntax, `3`=dup field, `4`=version, `5`=mode, `6`=max_age, `7`=mx pattern, `8`=tlsrpt policy-type, `9`=tlsrpt count, `10`=tlsrpt detail, `11`=tlsrpt date-range).
- `s[1600..1615]`: MX pattern table (`(start, len)` × up to 8 entries).
- `s[7936..7943]`: summary `(overall_ok, passed, total, last_fail, parse_ok, guard_ok, abi_ver=1, magic=1297367379)`.
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` flags for checks `1..42`.
