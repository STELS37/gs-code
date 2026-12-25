# Pure-GS Zero-Libc CBOR (RFC 8949) & MessagePack Binary RPC Codec Gate

Standalone deterministic zero-libc ELF64 subsystem under `selfhost-pure-gs/integrations/cbor-msgpack-pure-gs/`.
Pure `iterate(...)` loops (zero recursion) and single-use linear `s:ints` passing per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`.

## Artifacts

- `cbor_msgpack_pure_gs_gate.gs` — Pure-GS implementation and 32-check fail-closed self-gate
- `cbor_msgpack_pure_gs_gate.elf` — static zero-libc ELF64 (`417,514 B`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`)
- `SHA256SUMS` — SHA-256 checksums for source, binary, and README

## Build

```sh
gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/cbor-msgpack-pure-gs/cbor_msgpack_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/cbor-msgpack-pure-gs/cbor_msgpack_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Coverage (32/32 PASS under `env -i PATH=""`)

- **Checks 1–12 (CBOR Positive & RFC 8949 Appendix A):** Canonical unsigned ints (0..u64 max), negative ints (major 1), byte strings (major 2), ASCII and multi-byte UTF-8 text strings (major 3), simple values (`false`/`true`/`null`/`undefined`/16/32/255) and float16/float64 headers (major 7), tags (major 6), nested arrays (major 4) and maps (major 5), and exact `max_depth = 8` boundary.
- **Checks 13–22 (CBOR Negative Fail-Closed):** Non-canonical 1/2/4/8-byte lengths (`err=2`), indefinite-length rejection for major types 2..5 (`err=3`), truncated payloads (`err=1`), trailing garbage (`err=4`), nesting depth overflow (`depth=9 > 8`, `err=5`), reserved simple values (`0xf8 0x00..0x1f`, `err=6`), reserved additional info (`0x1c`/`0xfc`, `err=8`), bare break (`0xff`, `err=3`), invalid UTF-8 (`80`, `c0 af`, `ed a0 80`, `err=7`), and empty input (`err=1`).
- **Checks 23–32 (MessagePack Positive & Negative Fail-Closed):** `nil`/`bool`, positive/negative `fixint`, `uint8..64`, `int8..64`, `fixstr`/`str8`/`str16`, `bin8`/`bin16`, nested `fixmap`/`fixarray`/`array16`, plus fail-closed rejection of reserved byte `0xc1` (`err=2`), truncated payloads (`err=1`), trailing garbage (`err=3`), nesting depth overflow (`err=4`), and invalid UTF-8 (`err=5`).

## Region Summary ABI (`s[7936..7943]`)

- `s[7936]` = `overall_ok` (`1`)
- `s[7937]` = `passed` (`32`)
- `s[7938]` = `total` (`32`)
- `s[7939]` = `last_fail` (`0`)
- `s[7940]` = `cbor_pos_ok` (`1`)
- `s[7941]` = `cbor_neg_ok` (`1`)
- `s[7942]` = `mp_ok` (`1`)
- `s[7943]` = `magic` (`1128419152` = `0x43424D50`)
- `s[7944..7975]` = per-check `PASS(1)/FAIL(0)` flags (`1..32`)

2-run stdout SHA-256 parity (`env -i PATH=""`, 8-word geo header + 32,768-byte zeroed payload): `d41a3944e9a573a3f1e07c6817e88be82aba383ba77876663d7ed3fe72572210` (`32,768 B`).
