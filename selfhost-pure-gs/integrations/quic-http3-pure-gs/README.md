# Pure-GS Zero-Libc QUIC (RFC 9000) & HTTP/3 (RFC 9114) Framing Gate

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/quic-http3-pure-gs/`.
Pure `iterate(...)` loops (zero recursion) and single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `quic_http3_pure_gs_gate.gs` — Pure-GS implementation and 32-check fail-closed self-gate
- `quic_http3_pure_gs_gate.elf` — static zero-libc ELF64 (`292,090 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source and binary

## Build

```sh
gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/quic-http3-pure-gs/quic_http3_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/quic-http3-pure-gs/quic_http3_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (32/32 PASS under `env -i PATH=""`)

- **Checks 1–8 (RFC 9000 §16 Varint):** 1/2/4/8-byte roundtrips including RFC 9000 §A.1 vectors (`0x25`, `0x7bbd`, `0x9d7f3e7d`, `0xc2197c5eff14e88c`, max 62-bit), plus fail-closed rejection of non-canonical 2/4/8-byte encodings, truncated inputs, and out-of-range values.
- **Checks 9–14 (RFC 9000 §17 Packet Headers):** Long Header (`Initial`, `0-RTT`, `Handshake`, `Retry`) and Short Header (1-RTT spin/key-phase/pn_len) roundtrips, plus fail-closed rejection of DCID/SCID length `> 20`, missing fixed bit, and truncated headers.
- **Checks 15–22 (RFC 9000 §19 Frames):** `PADDING` (`0x00`), `PING` (`0x01`), `ACK` (`0x02`), `CRYPTO` (`0x06`), `STREAM` (`0x08..0x0f`), `MAX_DATA` (`0x10`), and `CONNECTION_CLOSE` (`0x1c`/`0x1d`) codecs, plus fail-closed rejection of truncated frames, oversize payloads/reasons, and unknown frame types.
- **Checks 23–32 (RFC 9114 HTTP/3 Framing & Unidir Stream Types):** `DATA` (`0x00`), `HEADERS` (`0x01`), `SETTINGS` (`0x04`), `GOAWAY` (`0x07`), `MAX_PUSH_ID` (`0x0d`), unidirectional stream types (`0x00` Control, `0x02` QPACK Encoder, `0x03` QPACK Decoder), plus fail-closed rejection of reserved HTTP/2 frame types (`0x02`, `0x03`, `0x05`, `0x06`), truncated headers, oversize payloads, malformed `SETTINGS`/`GOAWAY`, and unknown/empty unidirectional stream types.

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`32`)
- `s[7938]` = `total` (`32`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `varint_ok` (`1`)
- `s[7941]` = `quic_ok` (`1`)
- `s[7942]` = `h3_ok` (`1`)
- `s[7943]` = `magic` (`1364543795` = `0x51334833`)
- `s[7944..7975]` = per-check `PASS(1)/FAIL(0)` flags (`1..32`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8192-word zeroed input header): `c4ed00aaddac7d34642956962867bb7e130fdb60a4f03e6599514493a706366d` (`32,768 B`).
