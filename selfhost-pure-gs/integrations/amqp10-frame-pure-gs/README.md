# amqp10-frame-pure-gs

Standalone deterministic **Pure-GS zero-libc** OASIS AMQP 1.0 protocol header, frame header/performative verifier, and SASL mechanism policy guard:
- **Protocol Header (8 B)**: exact `"AMQP"` magic, protocol ID `0` (AMQP 1.0) or `3` (SASL), version `1.0.0`, rejects downgrade (`0-9-1`, `1.1.0`), wrong magic or length.
- **Frame Framing**: `SIZE` anti-DoS bounds (`8..65536`), `DOFF >= 2` and `DOFF * 4 <= SIZE`, `TYPE` allowlist (`0x00`/`0x01`), extended header skipping, truncation/trailing-byte rejection, empty heartbeat frame support (`TYPE=0x00` only).
- **Performative & SASL Descriptors**: `0x53` (`smallulong`) and `0x80` (`ulong` 8B BE) descriptor validation with `LIST` constructor check; allowlist AMQP `0x10..0x18` and SASL `0x40..0x44`, rejects cross-type and unknown descriptors.
- **SASL Policy Guard**: allows `SCRAM-SHA-256` and `EXTERNAL`; rejects `PLAIN`, `ANONYMOUS`, empty, unknown, and oversized (`> 20` B) mechanisms in strict mode.

Zero recursion, strict single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, no signed `i32` bit-31 shifts, zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify

```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/amqp10-frame-pure-gs/amqp10_frame_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/amqp10-frame-pure-gs/amqp10_frame_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c selfhost-pure-gs/integrations/amqp10-frame-pure-gs/SHA256SUMS
```

## Region ABI (`s`: 8192 `i32` words, 32768 B LE)
- `s[0..511]`: input AMQP 1.0 header / frame / SASL mechanism bytes (1 byte per `i32` word, masked `& 255`)
- `s[1024..1033]`: error code, protocol ID, frame `SIZE`/`DOFF`/`TYPE`/`CHANNEL`, descriptor code, heartbeat & SASL flags
- `s[7936..7943]`: summary tuple `(overall_ok, passed, total, last_fail, frame_ok, sasl_ok, abi_ver=1, magic=0x414D5150 "AMQP")`
- `s[7944..7985]`: per-check `PASS(1)/FAIL(0)` flags (`1..42`)

## Checks Breakdown (`42/42 PASS`)
- `1–10`: AMQP 1.0 / SASL 8-byte protocol header validation & downgrade rejection
- `11–22`: frame `SIZE`/`DOFF`/`TYPE` bounds, truncation/trailing guards, heartbeat & extended header
- `23–35`: AMQP (`0x10..0x18`) & SASL (`0x40..0x44`) descriptors (`0x53`/`0x80`), cross-type & list-marker guards
- `36–42`: SASL mechanism policy (`SCRAM-SHA-256`, `EXTERNAL`, strict reject `PLAIN`/`ANONYMOUS`/empty/`>20B`)
