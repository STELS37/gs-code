# d80-c8050-disk-pure-gs

Standalone deterministic Pure-GS zero-libc validator for the **Commodore 8050 `.d80`** disk image geometry and CBM DOS 2.5C track-39/sector-0 256-byte header block.

## Scope

- Header block (`256` bytes, track 39 / sector 0):
  - `0x00`: `first_bam_track == 38`
  - `0x01`: `first_bam_sector == 0`
  - `0x02`: `dos_version == 0x43` (`'C'`)
  - `0x03`: `unused_03 == 0x00`
  - `0x06..0x15` (`16` bytes): `disk_name` (printable ASCII `0x20..0x7E` or PETSCII shifted space `0xA0`)
  - `0x16..0x17`, `0x1A`, `0x1D..0x20`: exact `0xA0` filler bytes
  - `0x18..0x19`: 2-byte `disk_id`
  - `0x1B..0x1C`: exact `dos_type` `"2C"` (`0x32 0x43`)
- Optional full-image size check (`img_len != 0`):
  - Standard: `533248` bytes (`2083 * 256` sectors)
  - With error map: `536832` bytes (`2097 * 256` sectors)

## Error Codes

| Code | Meaning |
| --- | --- |
| `0` | Valid `.d80` track-39 header (and optional full-image size) |
| `1` | Truncated header block (`buf_len < 256`) |
| `2` | Bad BAM link (`0x00 != 38` or `0x01 != 0`) |
| `3` | Wrong DOS version (`0x02 != 0x43`) |
| `4` | Non-zero `unused_03` (`0x03 != 0x00`) |
| `5` | Invalid byte in `disk_name` (`0x06..0x15`) |
| `6` | Bad `0xA0` filler byte (`0x16..0x17`, `0x1A`, `0x1D..0x20`) |
| `7` | Invalid `dos_type` (`0x1B..0x1C != "2C"`) |
| `8` | Non-standard full-image size |

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  d80_c8050_disk_pure_gs_gate.gs d80_c8050_disk_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 0755 d80_c8050_disk_pure_gs_gate.elf
sha256sum -c SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`<8i` summary at word index `7936..7943`, per-test flags at `7944..7987`).

Expected summary: `total=44, pass=44, fail=0`, `magic_tag=0x44383043` (`1144533059`).
