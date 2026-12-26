# geotiff-gtif-key-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for GeoTIFF (`II`/`MM`) classic TIFF headers, IFD0 entry ordering, and `GeoKeyDirectoryTag` (`0x87AF`) structure & location bounds.

## Scope

- Accepts little-endian (`"II"`, `0x49 0x49`) and big-endian (`"MM"`, `0x4D 0x4D`) TIFF headers (`buf_len >= 8`, magic `0x002A`).
- Validates IFD0 offset (`>= 8`, in bounds), entry count (`1..64`), full table bounds, and strict ascending tag ID order.
- Locates `GeoKeyDirectoryTag` (`0x87AF`, type `SHORT=3`, `count >= 4`, `(count - 4) % 4 == 0`, in-bounds offset).
- Validates GeoKey header (`KeyDirectoryVersion == 1`, `KeyRevision == 1`, `NumberOfKeys == (count - 4) / 4`).
- Checks per-key `TIFFTagLocation` in `{0, 0x87B0, 0x87B1}`:
  - `0`: inline `SHORT`, requires `Count == 1`.
  - `0x87B0` (`GeoDoubleParamsTag`, type `DOUBLE=12`): tag present, in-bounds slice `value_offset + count <= dbl_params_count`.
  - `0x87B1` (`GeoAsciiParamsTag`, type `ASCII=2`): tag present, in-bounds slice `value_offset + count <= ascii_params_count`.
- 44 built-in self-test vectors covering LE/BE valid layouts, partial slices, truncation, bad endian, bad magic, unsorted/duplicate IFD0 tags, missing/mistyped/misaligned `0x87AF`, bad version/revision/count, invalid location, and OOB references.

## Build & Run

```sh
selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/geotiff-gtif-key-hdr-pure-gs/geotiff_gtif_key_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/geotiff-gtif-key-hdr-pure-gs/geotiff_gtif_key_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Outputs summary tuple `(1, 44, 44, 0, 1, 1, 1, 0x47544946)` (`"GTIF"`) in `s[0..7]` under `env -i PATH=""`.
