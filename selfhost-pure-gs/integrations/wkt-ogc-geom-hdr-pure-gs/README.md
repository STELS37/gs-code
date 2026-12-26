# wkt-ogc-geom-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for OGC Well-Known Text (`WKT`) geometry strings: `POINT`, `LINESTRING`, `POLYGON`, `MULTIPOINT`, and `EMPTY` (case-insensitive), balanced parentheses, point-count constraints, closed polygon rings (`first == last`, scaled to 6 fractional digits), and optional WGS84 coordinate bounds (`x ∈ [-180, 180]`, `y ∈ [-90, 90]`).

## Artifacts

- `wkt_ogc_geom_hdr_pure_gs_gate.gs` — pure-GS source (strict single-use linear `s:ints`, flat `iterate(...)`, zero recursion, zero libc)
- `wkt_ogc_geom_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 binary (`` bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- `SHA256SUMS` — checksums for source, binary, and README

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/wkt-ogc-geom-hdr-pure-gs/wkt_ogc_geom_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/wkt-ogc-geom-hdr-pure-gs/wkt_ogc_geom_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Self-test region ABI (`8192` `i32` words / `32768` B LE):
- `s[7936..7943]`: `(1, 44, 44, -1, 1, 1, 1, 0x574B5432)` (`"WKT2"`)
- `s[7944..7987]`: 44/44 per-check PASS flags
