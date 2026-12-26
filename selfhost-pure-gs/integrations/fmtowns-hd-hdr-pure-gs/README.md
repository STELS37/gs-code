# fmtowns-hd-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc validator for the **Fujitsu FM Towns `"IPL4"`** boot sector & partition descriptor header.

## Scope

- Header (`0x00..0x1F`, 32 bytes) + flat iterative partition entry table (`0x20..0x5F`, `1..4` × 16-byte entries):
  - `0x00..0x03`: exact 4-byte ASCII magic `"IPL4"` (`0x49 0x50 0x4C 0x34`).
  - `0x04..0x05`: LE16 `sector_size` in `{256, 512, 1024, 2048}`.
  - `0x06`: `part_count` in `1..4`.
  - `0x08..0x17`: 16-byte printable ASCII `volume_label` (`0x20..0x7E`).
  - `0x18..0x1B`: LE32 `disk_total_sectors` (`> 0`, MSB `< 128`).
  - Per partition entry (`16` bytes): `boot_flag` in `{0x00, 0x80}`, `part_type` in `1..31`, LE32 `start_lba` and `sector_count > 0` (MSB `< 128`), overflow-safe bounds `start_lba <= disk_total_sectors` and `sector_count <= disk_total_sectors - start_lba`.

## Error Codes

| Code | Meaning |
| --- | --- |
| `0` | Valid FM Towns `IPL4` boot header & partition table |
| `1` | Truncated header or partition table |
| `2` | Bad magic (expected `"IPL4"`) |
| `3` | Invalid `sector_size` (expected `256`, `512`, `1024`, or `2048`) |
| `4` | Invalid `part_count` (expected `1..4`) |
| `5` | Non-printable byte in `volume_label` (`0x08..0x17`) |
| `6` | Zero or bit-31-overflow `disk_total_sectors` |
| `7` | Invalid partition entry field or bit-31 MSB overflow |
| `8` | Partition LBA out of bounds |

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  fmtowns_hd_hdr_pure_gs_gate.gs fmtowns_hd_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 0755 fmtowns_hd_hdr_pure_gs_gate.elf
sha256sum -c SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`<8i` summary at word index `7936..7943`, per-test flags at `7944..7987`).

Expected summary: `total=44, pass=44, fail=0`, `magic_tag=0x49504C34` (`1229999156`).
