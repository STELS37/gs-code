# Sun Rasterfile (.ras/.sun) 32-Byte Header Pure-GS Zero-Libc Guard

Autonomous deterministic Pure-GS zero-libc parser and security verifier for Sun Rasterfile (`.ras`/`.sun`) 32-byte BE32 headers (`selfhost-pure-gs/integrations/sun-raster-hdr-pure-gs/`).

## Properties
- **Strict linear `s:ints`**: zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts.
- **Header framing**: `buf_len >= 32`, exact BE32 magic `0x59A66A95`, `1 <= ras_width <= 16384`, `1 <= ras_height <= 16384`, `ras_depth` in `{1, 8, 24, 32}`, `ras_type` in `{0, 1, 2, 3}` (`RT_OLD`/`RT_STANDARD`/`RT_BYTE_ENCODED`/`RT_FORMAT_RGB`), `ras_maptype` in `{0, 1, 2}` (`RMT_NONE`/`RMT_EQUAL_RGB`/`RMT_RAW`).
- **Security & bounds guards**: `ras_maplength == 0` for `RMT_NONE`, `1 <= ras_maplength <= 768` (and `% 3 == 0` for `RMT_EQUAL_RGB`), overflow-checked `row_stride_even * ras_height`, exact `ras_length == row_stride_even * ras_height` for `RT_STANDARD`/`RT_FORMAT_RGB`, and exact `32 + ras_maplength + ras_length == buf_len` (rejecting truncation, trailing bytes, and overflow).
- **Standalone deterministic ELF64**: `sun_raster_hdr_pure_gs_gate.elf` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).

## Build & Verify
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/sun-raster-hdr-pure-gs/sun_raster_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/sun-raster-hdr-pure-gs/sun_raster_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

ABI: stdin `<Q` `8192` + `32768` zero bytes under `env -i PATH=""`; stdout `32768` bytes (`<8192i`).

## Files
- `sun_raster_hdr_pure_gs_gate.gs`
- `sun_raster_hdr_pure_gs_gate.elf`
- `README.md`
- `SHA256SUMS`
