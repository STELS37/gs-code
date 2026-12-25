# tracecontext-gcra-pure-gs

Standalone deterministic **Pure-GS zero-libc** subsystem implementing:
- **W3C `traceparent`** strict parser & validator (`00-<32-lhex>-<16-lhex>-<2-lhex>`, rejects wrong length/version/delimiter, uppercase/non-hex, all-zero `trace-id` and `parent-id`).
- **W3C `tracestate`** parser & validator (lowercase/token key rules, value charset, control-byte reject, duplicate-key detection, configurable pair-count limit).
- **W3C Baggage** parser & validator (RFC 7230 token keys, control-byte reject, duplicate-key detection, missing `=` reject).
- **Deterministic GCRA** (Generic Cell Rate Algorithm) rate-limiter (`tat`, burst tolerance `tau = T * B`, `allow`/`deny`, `retry_after`, clock-skew safe, negative/overflow fail-closed).
- **Deterministic Token-Bucket** rate-limiter (capped refill, `retry_after`, clock-skew safe, negative/overflow fail-closed).

Zero recursion, strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/tracecontext-gcra-pure-gs/tracecontext_gcra_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/tracecontext-gcra-pure-gs/tracecontext_gcra_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/tracecontext-gcra-pure-gs/SHA256SUMS
```

## Region ABI (`s`: 8192 `i32` words, 32768 bytes LE)
- `s[0..511]`: input byte buffer (1 byte per `i32` word, masked `& 255`)
- `s[1024..1041]`: status, `err_code`, `trace_flags`, `sampled`, `pair_count`, GCRA (`tat`, `allow`, `retry_after`), Token-Bucket (`tokens`, `last_ts`, `allow`, `retry_after`)
- `s[2048..2111]`: key hash & length tables (up to 32 keys for duplicate detection)
- `s[7936..7943]`: summary tuple `(overall_ok, passed, total, last_fail, tc_ok, gcra_ok, abi_ver=1, magic=0x54434743 "TCGC")`
- `s[7944..7983]`: per-check `PASS(1)/FAIL(0)` flags (`1..40`)

## Checks Breakdown (`40/40 PASS`)
- `1–10`: W3C `traceparent`
- `11–18`: W3C `tracestate`
- `19–22`: W3C Baggage
- `23–32`: Deterministic GCRA rate-limiter
- `33–40`: Deterministic Token-Bucket rate-limiter
