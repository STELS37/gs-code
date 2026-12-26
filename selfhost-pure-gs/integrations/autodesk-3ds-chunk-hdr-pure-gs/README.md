# autodesk-3ds-chunk-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for the Autodesk 3D Studio (`.3DS`) binary chunk-tree header (`0x4D4D` `MAIN3DS`), chunk length bounds, and flat top-level sub-chunk walker.

## Build & ABI

- Compiler: `selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile autodesk_3ds_chunk_hdr_pure_gs_gate.gs autodesk_3ds_chunk_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Runtime ABI: `env -i PATH="" ./autodesk_3ds_chunk_hdr_pure_gs_gate.elf` with 8-byte LE64 prefix `8192` + `32768` zero bytes on stdin; writes `32768` bytes (`8192` LE32 words) to stdout.
- Summary words `0..7`: `(1, 44, 44, 0, 1, 1, 1, 827540531)` (`"3DS1"`).

## Validation Coverage (`44/44`)

- Root header (`0x00..0x05`): `buf_len >= 6`, LE16 `chunk_id == 0x4D4D` (`MAIN3DS`), bit-31-safe LE32 `chunk_len >= 6 && == buf_len`.
- Flat top-level sub-chunk walk (`iterate`, max 64 chunks): checks `off + 6 <= chunk_len`, bit-31-safe `sub_len >= 6`, `sub_len <= chunk_len - off`, exact consumption of `MAIN3DS`, and bitmask recognition of `0x0002` `M3D_VERSION` (1), `0x3D3D` `EDIT3DS` (2), `0xB000` `KFDATA` (4).
- Validates `M3D_VERSION` when present: `sub_len == 10` and bit-31-safe LE32 `version == 3`.
- Rejects truncation, bad `MAIN3DS` magic, length mismatch, bit-31 lengths, truncated sub-chunk headers, `sub_len < 6`, OOB sub-chunks, and invalid `M3D_VERSION`.
