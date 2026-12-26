# ARM ASTC Texture Container Header Pure-GS Zero-Libc Guard

Autonomous deterministic Pure-GS zero-libc parser and security verifier for ARM ASTC texture container headers (`selfhost-pure-gs/integrations/astc-texture-hdr-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.
- **Header framing**: exact 4-byte LE magic `0x5CA1AB13` (`0x13 0xAB 0xA1 0x5C`), official 2D footprint allowlist (`4x4`, `5x4`, `5x5`, `6x5`, `6x6`, `8x5`, `8x6`, `10x5`, `10x6`, `8x8`, `10x8`, `10x10`, `12x10`, `12x12` with `block_z == 1`) and 3D footprint allowlist (`3x3x3`, `4x3x3`, `4x4x3`, `4x4x4`, `5x4x4`, `5x5x4`, `5x5x5`, `6x5x5`, `6x6x5`, `6x6x6`).
- **Geometry & security guards**: `1 <= dim_x <= 16384`, `1 <= dim_y <= 16384`, `1 <= dim_z <= 1024`, overflow-checked block count `ceil(dim_x/block_x) * ceil(dim_y/block_y) * ceil(dim_z/block_z)`, exact payload size match `16 + block_count * 16 == buf_len` (rejecting truncation, trailing garbage, zero dimensions, invalid footprints, and overflow).
- **Standalone deterministic ELF64**: `astc_texture_hdr_pure_gs_gate.elf` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/astc-texture-hdr-pure-gs/astc_texture_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/astc-texture-hdr-pure-gs/astc_texture_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

ABI: stdin `<Q` `8192` + `32768` zero bytes under `env -i PATH=""`; stdout `32768` bytes (`<8192i`).

## Files
- `astc_texture_hdr_pure_gs_gate.gs`
- `astc_texture_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
