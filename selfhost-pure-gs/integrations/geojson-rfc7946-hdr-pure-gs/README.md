# geojson-rfc7946-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 7946 GeoJSON header, structure, and WGS84 coordinate bounds validator gate (`BL-051`).

## Scope & Guarantees
- **Single-pass flat ASCII/UTF-8 JSON scanner** (zero recursion, zero nested `iterate`, strict linear `s:ints`, zero libc).
- **Framing & string safety:** balanced `{}` / `[]` with max nesting depth `<= 16`, quoted strings with backslash escapes, rejects control chars (`< 0x20` except `\t\n\r`, `0x7F`), invalid UTF-8 bytes (`0xC0`, `0xC1`, `>= 0xF5`), non-object top level, and trailing garbage.
- **RFC 7946 schema checks:**
  - Top-level `"type"` enum in `{"FeatureCollection", "Feature", "Point", "LineString", "Polygon", "MultiPoint"}`.
  - Required `"features"` array on `FeatureCollection`.
  - Required `"geometry"` and `"properties"` keys on `Feature`.
  - Required `"coordinates"` array on geometry objects.
- **WGS84 bounds:** validates `lon` in `[-180, 180]` and `lat` in `[-90, 90]` (including fractional overflow checks such as `180.1`, `-180.5`, `90.01`, `-90.1`) across coordinate arrays.

## Gate & ABI
- Source: `geojson_rfc7946_hdr_pure_gs_gate.gs`
- Binary: `geojson_rfc7946_hdr_pure_gs_gate.elf` (compiled with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Checks: `44/44` (`s[7936..7943] = (0, total, passed, failed, last_id, last_ok, magic=0x474A534E, all_ok)`)
