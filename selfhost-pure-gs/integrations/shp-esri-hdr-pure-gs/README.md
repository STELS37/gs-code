# ESRI Shapefile `.shp` Header Guard (Pure-GS Zero-Libc)

Standalone deterministic Pure-GS zero-libc strict parser and security verifier for ESRI Shapefile `.shp` 100-byte main file headers under `selfhost-pure-gs/integrations/shp-esri-hdr-pure-gs/`.

## Build
```sh
gs_driver_p3.elf --det-compile shp_esri_hdr_pure_gs_gate.gs shp_esri_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Checks (44/44)
- Framing: `buf_len >= 100`, exact BE32 `file_code == 9994`, unused bytes `4..23` all zero, BE32 `file_length_words >= 50` with `file_length_words * 2 == buf_len` (even `buf_len`, bit 31 clear), LE32 `version == 1000`.
- Shape type allowlist: `{0, 1, 3, 5, 8, 11, 13, 15, 18, 21, 23, 25, 28, 31}`.
- IEEE-754 LE64 bounding box guards: exponents `!= 0x7FF` (no NaN/Inf) across `Xmin, Ymin, Xmax, Ymax, Zmin, Zmax, Mmin, Mmax`; exact signed/magnitude order check rejecting `Xmin > Xmax` and `Ymin > Ymax` (with `+0.0 == -0.0`).

## Runtime ABI
- Input: `<Q4096i` (`4096` i32 LE words, `op=1` single case with `w[1]=buf_len` and header bytes at `w[16..115]`, `op=99` 44-test selftest).
- Output: `16384` bytes (`w[0]=1397248033 ("SHP!")`, `w[1]=OK`, `w[2]=ERR`, `w[3]=shape_type/TOTAL`, `w[4]=PASS`).
- Executed under `env -i PATH=""`, `INTERP=0 DYNAMIC=0 NEEDED=0`, deterministic 2-run SHA-256 parity.
