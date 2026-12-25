# Pure-GS Zero-Libc HTTP/2 (RFC 9113) & HPACK (RFC 7541) Frame Codec Gate

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/http2-hpack-pure-gs/`.
Pure `iterate(...)` loops (zero recursion) and single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `http2_hpack_pure_gs_gate.gs` — Pure-GS implementation and 36-check fail-closed self-gate
- `http2_hpack_pure_gs_gate.elf` — static zero-libc ELF64 (`117,866 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/http2-hpack-pure-gs/http2_hpack_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/http2-hpack-pure-gs/http2_hpack_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (36/36 PASS under `env -i PATH=""`)

- **Checks 1–18 (HTTP/2 RFC 9113):**
  - 24-byte connection preface emission & verification (reject bad byte / truncation)
  - 9-byte frame header encode/decode (`Length`, `Type`, `Flags`, `R-bit`, 31-bit `Stream ID`), reserved R-bit (ignored vs strict rejection), oversized frame (`> max_frame_size`), truncated header/payload
  - `DATA` (`0x00`) with `PADDED` (`0x08`) and invalid padding rejection
  - `HEADERS` (`0x01`) with `PADDED` (`0x08`) + `PRIORITY` (`0x20`), stream-0 violation & client stream-oddity rejection
  - `SETTINGS` (`0x04`) multi-entry validation, non-zero stream, ACK-with-payload, `len % 6`, `ENABLE_PUSH`, `MAX_FRAME_SIZE` bounds
  - `PING` (`0x06`), `RST_STREAM` (`0x03`), `GOAWAY` (`0x07`), `WINDOW_UPDATE` (`0x08`) with length, stream, and zero-increment checks
  - Safe 31-bit flow-control window add/sub with overflow & negative window rejection
- **Checks 19–36 (HPACK RFC 7541):**
  - Integer prefix encoding/decoding (§5.1) matching Appendix C.1.1 (`10`/5), C.1.2 (`1337`/5), C.1.3 (`42`/8) plus truncated, overflowing, and invalid prefix-width rejections
  - Static table lookup (key entries + bounds rejection `0` / `62`)
  - Dynamic table (16 slots) with RFC 7541 §4.1 size accounting, FIFO eviction, oversized-entry clear (§4.4), and max size update with protocol limit enforcement
  - Header field representations (§6.1–§6.3): Indexed, Literal Incremental, Literal Never-Indexed, Dynamic Table Size Update wire decoding
  - String literal decode (§5.2) with truncation rejection and Huffman EOS / trailing-padding validation

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`36`)
- `s[7938]` = `total` (`36`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `h2_ok` (`1`)
- `s[7941]` = `hpack_ok` (`1`)
- `s[7942]` = `abi_ver` (`1`)
- `s[7943]` = `magic` (`1211254864` = `0x48324850` `"H2HP"`)
- `s[7944..7979]` = per-check `PASS(1)/FAIL(0)` flags (`1..36`)

2-run stdout SHA-256 parity (`env -i PATH=""`, `<Q 8192` + 32,768 zero bytes): `49c654c387b324845776caa2a666f0960c1711fcddcedcbcaac482c88339e30d` (`32,768 B`).
