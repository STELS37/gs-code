# UN/EDIFACT & ANSI X12 EDI Envelope Guard (Pure-GS zero-libc)

Autonomous deterministic Pure-GS zero-libc parser and security verifier for UN/EDIFACT and ANSI X12 EDI envelopes.

## Scope
- **UN/EDIFACT**: optional 9-byte `UNA` header with printable uniqueness check (no delimiter collisions), mandatory `UNB`/`UNZ` envelope matching control ref & message count, `UNH`/`UNT` segment count & message ref match, release char (`?`) escaping for `?'` and `??`, rejects missing terminators, empty segments, control/NUL injection, and trailing garbage after `UNZ`.
- **ANSI X12**: exact 106-byte `ISA` header with 16 fixed separator positions & unique printable delimiters, balanced `GS`/`GE` and `ST`/`SE` control numbers & counts, `IEA` matching `ISA13` and group count, rejects control bytes/NUL injection, enforces anti-DoS caps (`<= 32` segments, `<= 256 B` per segment).

## Build & Gate
```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/edifact-x12-pure-gs/edifact_x12_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/edifact-x12-pure-gs/edifact_x12_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
```

## Summary ABI
- Input: `u64_le(8192)` + 32,768 zero bytes.
- Output: 32,768 bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok, passed, total=44, first_fail, edifact_ok, x12_hdr_ok, x12_env_ok, magic=0x45444958 "EDIX")`.
- `s[7944..7987]`: per-check PASS flags (`0..43`).
