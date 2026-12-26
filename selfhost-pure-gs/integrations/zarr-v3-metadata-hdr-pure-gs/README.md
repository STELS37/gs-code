# zarr-v3-metadata-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for Zarr v3 `zarr.json` metadata documents.

## Validated Rules
- Balanced JSON `{}` / `[]` framing (depth `<= 16`), quoted strings with backslash escapes, strict top-level object root, and trailing-comma rejection.
- Required top-level `"zarr_format": 3` (integer; rejects 1, 2, 30, string `"3"`, missing).
- Required top-level `"node_type"` in `{"array", "group"}`.
- Rejects duplicate top-level required keys.
- For `"array"`: requires non-empty `"shape"` array of non-negative integers, `"data_type"` in the 11-type allowlist (`bool`, `int8`, `int16`, `int32`, `int64`, `uint8`, `uint16`, `uint32`, `uint64`, `float32`, `float64`), `"chunk_grid"` object with `"name": "regular"`, and non-empty `"codecs"` array.

## Build & Verify
```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/zarr-v3-metadata-hdr-pure-gs/zarr_v3_metadata_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/zarr-v3-metadata-hdr-pure-gs/zarr_v3_metadata_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

- ELF64 size: `155194` bytes (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- ELF64 SHA-256: `9def2f367ccb690a68f81d7418c0fae1f7f7724c7f8ef88f06b0caa538c6c9be`
- Self-test: `44/44 PASS` (`MAGIC=0x5A415233`, `ALL_OK=1`)
- 2-run output parity SHA-256 (`env -i PATH=""`, `nw=8192`): `88196715faacb3a0757a28b2b2b0fda5df960560957e01775aec1f2ae5884aab`
