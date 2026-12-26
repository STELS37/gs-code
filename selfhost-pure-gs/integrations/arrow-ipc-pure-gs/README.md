# arrow-ipc-pure-gs

Autonomous deterministic Pure-GS zero-libc Apache Arrow IPC streaming encapsulated message parser & security verifier.

## Scope & Guarantees

- **Strict linear `s:ints`**: no recursion, `iterate` loops only, single-use bindings, zero signed bit-31 shifts; zero modifications to `std/`, `src/selfhost/`, `selfhost-pure-gs/gen/*.elf`, or `flatbuf-wire-pure-gs/`.
- **Arrow IPC framing**:
  - Exact `0xFFFFFFFF` continuation indicator (legacy unprefixed format rejected in strict mode).
  - 8-byte aligned `metadata_length` (`24..4096` for messages, `0` for EOS with no trailing bytes, rejecting negative/overflowed lengths).
  - Exact metadata + body bounds matching buffer length (rejecting truncation and trailing garbage).
- **Security guards**:
  - `MetadataVersion` allowlist (`V4=3`, `V5=4`).
  - `MessageHeader` allowlist (`Schema=1`, `DictionaryBatch=2`, `RecordBatch=3`, `Tensor=4`).
  - Compression policy guard (rejects disallowed/unknown codecs and compression abuse on `Schema`/`Tensor`).
  - `bodyLength` non-negative, 8-byte aligned, capped `<= 65536`, `== 0` on `Schema`.
  - Anti-DoS caps on `custom_metadata_count` (`<= 16`) and `node_or_field_count` (`<= 64`), zero reserved bytes enforcement.
- **Zero-libc deterministic ELF64**: `gs_driver_p3.elf --det-compile`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
../../runtime/gs_driver_p3.elf --det-compile \
  arrow_ipc_pure_gs_gate.gs \
  arrow_ipc_pure_gs_gate.elf \
  --geo 8192,0,0 --region-result
sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(8192)` followed by `32768` zero bytes.
- `stdout`: `32768` bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok, passed, total=44, first_fail, framing_ok, header_ok, bounds_ok, magic=1095914071)` (`0x41525257`, `"ARRW"`).
- `s[7944..7987]`: per-check pass flags (`1..44`).

## Latest Verification

- Binary: `arrow_ipc_pure_gs_gate.elf` (`` bytes, SHA-256 ``)
- Headers: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`
- Gate result (`env -i PATH=""`): `44/44 PASS`, ` ms`
- 2-run stdout SHA-256 parity: ``
