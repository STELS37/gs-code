# avro-ocf-pure-gs

Autonomous deterministic Pure-GS zero-libc Apache Avro Object Container File (OCF) parser & security verifier.

## Scope & Guarantees

- **Strict linear `s:ints`**: no recursion, `iterate` loops only, single-use bindings, zero signed bit-31 shifts; zero modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
- **Avro OCF framing**:
  - Exact 4-byte `"Obj\x01"` magic.
  - Canonical zigzag varint decoding (rejects overlong encodings, truncation, and >= 5-byte overflow).
  - Header metadata map (capped `<= 8` entries) requiring non-empty `avro.schema`, rejecting duplicate or control-byte keys.
  - `avro.codec` allowlist: `null`, `deflate`, `snappy`, `zstandard`.
  - Exact 16-byte header sync marker.
- **Data block & anti-DoS guards**:
  - Every block enforces `count >= 0` (`<= 10000`), `byte_size >= 0` (`<= 65536`), exact payload skip, and byte-exact trailing 16-byte sync marker match.
  - Rejects truncation and trailing garbage.
- **Zero-libc deterministic ELF64**: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
../../runtime/gs_driver_p3.elf --det-compile \
  avro_ocf_pure_gs_gate.gs \
  avro_ocf_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(8192)` followed by `32768` zero bytes.
- `stdout`: `32768` bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok, passed, total=44, first_fail, magic_varint_ok, meta_codec_ok, block_sync_ok, magic=1096176207)` (`0x4156524F`, `"AVRO"`).
- `s[7944..7987]`: per-check pass flags (`1..44`).

## Latest Verification

- Binary: `avro_ocf_pure_gs_gate.elf` (`` bytes, SHA-256 ``)
- Headers: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Gate result (`env -i PATH=""`): `44/44 PASS`, ` ms`
- 2-run stdout SHA-256 parity: ``
