# Apache ORC v1/v2 PostScript Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc parser and security verifier for Apache ORC v1/v2 file framing and protobuf PostScript headers (`orc_postscript_pure_gs_gate.{gs,elf}`).

## Verified Scope
- Exact leading 3-byte `"ORC"` magic check and trailing `ps_len` (`1..255`) with `3 + ps_len + 1 <= buf_len`.
- Trailing `"ORC"` string check inside protobuf PostScript field `8000`.
- Canonical unsigned varint decoder (rejects overlong encodings, truncation, and overflow past 4-byte positive i32 range).
- `compression` (field `2`) allowlist: `0` NONE, `1` ZLIB, `2` SNAPPY, `3` LZO, `4` LZ4, `5` ZSTD.
- `compressionBlockSize` (field `3`) anti-bomb cap: `<= 4194304` (4 MB).
- Section bounds guard: `3 + footerLength + metadataLength + ps_len + 1 <= buf_len`.
- Rejects duplicate critical fields (`1`, `2`, `3`, `5`, `8000`), field number `0`, and unsupported wire types.
- Strict linear `s:ints` (zero recursion, zero nested `iterate`, single-use `fn __l_*` helpers, no signed i32 bit-31 shifts).

## Build & Verify
```bash
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/orc-postscript-pure-gs/orc_postscript_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/orc-postscript-pure-gs/orc_postscript_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Executed under `env -i PATH=""` with 8192-word region framing (`struct.pack("<Q", 8192) + bytes(8192 * 8)` -> `32,768 B` stdout).
Checks: `44/44 PASS` (20 positive, 24 negative/fail-closed).
