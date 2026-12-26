# las-lidar-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc parser and security verifier gate for ASPRS LAS 1.0–1.4 (`"LASF"`) LiDAR point cloud 227-byte public header blocks.

## Coverage

- Public header block (227 B, `0x00..0xE2`, little-endian): exact `"LASF"` magic, `version_major == 1`, `version_minor` in `[0, 4]`, LE16 `header_size >= 227`, LE32 `offset_to_point_data >= header_size` (bit-31 guarded), `point_data_format` in `[0, 10]`, LE16 `point_data_record_len >= 20`, LE32 `num_point_records` (bit-31 guarded), and printable ASCII/NUL validation across `system_identifier` (`26..57`) and `generating_software` (`58..89`).
- Strict single-use linear `s:ints`, zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, no reserved keyword `record`.

## Build & Verify

```bash
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/las-lidar-hdr-pure-gs/las_lidar_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/las-lidar-hdr-pure-gs/las_lidar_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Execute with `env -i PATH=""` and stdin `struct.pack('<II', 8192, 0) + b'\x00' * 32768`.
Result header at `s[7936..7943]`: `(overall_ok=1, passed=44, total=44, last_fail=0, hdr_ok=1, sec_ok=1, abi_ver=1, magic=0x4C415331)`.
