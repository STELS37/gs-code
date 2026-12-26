# Garmin TCX v2 XML Header & Trackpoint Guard (Pure-GS Zero-Libc)

Deterministic standalone Pure-GS zero-libc validator for Garmin Training Center XML (`.TCX`) v2 framing, balanced activity/trackpoint hierarchy, RFC 3339 `<Id>` timestamps, and decimal coordinate bounds.

## Verified Checks (`44/44 PASS`)
- **Encoding & prolog:** rejects disallowed control bytes (allowing HT/LF/CR, printable ASCII, and UTF-8 `>= 0x80`), supports optional `<?xml ...?>` declaration.
- **Root `<TrainingCenterDatabase ...>`:** requires `xmlns` referencing `garmin.com/xmlschemas/TrainingCenterDatabase/v2`, closing `</TrainingCenterDatabase>`, and no trailing garbage.
- **Balanced tags & schemas:** validates `<Activities>`, `<Activity Sport="Running"|"Biking"|"Other">`, `<Id>` (RFC 3339 UTC `YYYY-MM-DDTHH:MM:SSZ`), `<Lap>`, `<Track>`, `<Trackpoint>`, `<Position>`, `<LatitudeDegrees>` (`[-90, 90]`), and `<LongitudeDegrees>` (`[-180, 180]`).
- **Build & runtime:** static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), `DET=true` via `gs_driver_p3.elf --det-compile`, 2x reproducible build & runtime SHA-256 parity under `env -i PATH=""`.

## Artifacts
- `tcx_garmin_xml_hdr_pure_gs_gate.gs`
- `tcx_garmin_xml_hdr_pure_gs_gate.elf` (`327130` B, SHA-256 `7ddf4d512d830dd85ac3b5ea641b620ddb9b5633263de78f0c5ca0687b19ab11`)
- Runtime output SHA-256: `942a5e040fedfecc21e6bb9dc611e0d1a21a4c46594f002a10b7bf4c30481828`
- `SHA256SUMS`
