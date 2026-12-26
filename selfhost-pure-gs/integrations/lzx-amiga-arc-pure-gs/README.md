# lzx-amiga-arc-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for the Amiga `.lzx` archive 10-byte Info Header and 31-byte File Header entry descriptor.

## Checks
- 10-byte Info Header (`0..9`): exact 3-byte ASCII magic `"LZX"` (`0x4C 0x5A 0x58`), `flags`, reserved bytes.
- 31-byte File Header entry descriptor (`10..40`):
  - `attributes` (`10`), `reserved` (`11`).
  - LE32 `unpacked_size` (`12..15`) and `packed_size` (`16..19`) with bit-31 clear.
  - `machine_type` (`20`) allowlist `0..20`.
  - `pack_mode` (`21`) in `{0, 2}`; store mode (`0`) enforces `packed_size == unpacked_size`.
  - `filename_len` (`23`) in `1..255` and `comment_len` (`24`) in `0..255`.
  - Header/data CRC32 slots (`25..40`).
- Filename (`41..41+filename_len-1`): printable ASCII (`0x20..0x7E`), rejects `..` path traversal.
- Bounds guard: `41 + filename_len + comment_len + packed_size <= buf_len`.

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  lzx_amiga_arc_pure_gs_gate.gs lzx_amiga_arc_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
