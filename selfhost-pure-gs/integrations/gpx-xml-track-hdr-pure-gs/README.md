# GPX 1.0/1.1 XML Track Header & Coordinate Guard (Pure-GS Zero-Libc)

Deterministic standalone Pure-GS zero-libc validator for GPX 1.0/1.1 GPS Exchange Format header framing, balanced tags, and decimal coordinate bounds.

## Verified Checks (`44/44 PASS`)
- **Encoding & prolog:** rejects disallowed control characters (allowing HT/LF/CR, printable ASCII, and UTF-8 bytes `>= 0x80`), supports optional `<?xml ...?>` declaration.
- **Root `<gpx ...>` header:** requires `version="1.0"` or `version="1.1"` and non-empty `creator="..."`, plus matching closing `</gpx>` with no trailing garbage.
- **Balanced tags & coordinates:** validates nested `<metadata>`, `<wpt>`, `<rte>`, `<trk>`, `<trkseg>`, and `<trkpt>` tags (including self-closing `/>`), enforcing decimal `lat` in `[-90, 90]` and `lon` in `[-180, 180]` on `<wpt>` and `<trkpt>`.
- **Build & runtime:** static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true` via `gs_driver_p3.elf --det-compile`, 2x reproducible build & runtime SHA-256 parity under `env -i PATH=""`.

## Artifacts
- `gpx_xml_track_hdr_pure_gs_gate.gs`
- `gpx_xml_track_hdr_pure_gs_gate.elf` (`165498` B, SHA-256 `b9c17be6e4049ab9946bfe6b48651e3b4518d6d418eaac1aa6585d3fd9c332d2`)
- Runtime output SHA-256: `74c0214a6d1219a3b3182e6c3831b13cc2b9fbdf5988a4509d8ca5bb6a222002`
- `SHA256SUMS`
