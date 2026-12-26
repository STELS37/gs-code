# geohash-base32-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for Geohash base32 encoding/decoding (alphabet `0-9b-hjkmnp-z`, length `1..12`), bit-31 safe fixed-point WGS84 bounding-box decoding (`lon ∈ [-180, 180]`, `lat ∈ [-90, 90]` scaled `1e-6` deg), prefix containment checks, and canonical round-trip encode/decode parity.

## Artifacts

- `geohash_base32_hdr_pure_gs_gate.gs` — pure-GS source (strict single-use linear `s:ints`, flat `iterate(...)`, zero recursion, zero libc)
- `geohash_base32_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 binary (`` bytes, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- `SHA256SUMS` — checksums for source, binary, and README

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/geohash-base32-hdr-pure-gs/geohash_base32_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/geohash-base32-hdr-pure-gs/geohash_base32_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Self-test region ABI (`8192` `i32` words / `32768` B LE):
- `s[7936..7943]`: `(1, 44, 44, -1, 1, 1, 1, 0x47484232)` (`"GHB2"`)
- `s[7944..7987]`: 44/44 per-check PASS flags
