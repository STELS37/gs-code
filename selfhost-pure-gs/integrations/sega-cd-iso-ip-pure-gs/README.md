# sega-cd-iso-ip-pure-gs

Standalone deterministic Pure-GS zero-libc validator for the **Sega CD / Mega-CD** 512-byte disc boot sector header (`0x000..0x1FF`).

## Scope

- Boot sector (`512` bytes):
  - `0x000..0x00F`: 16-byte disc ID (`"SEGADISCSYSTEM  "`, `"SEGABOOTDISC    "`, or `"SEGADISC        "`).
  - `0x010..0x01A`: 11-byte printable ASCII `volume_name` (`0x20..0x7E`).
  - `0x01C..0x01D`: BE16 `volume_system`.
  - `0x020..0x02A`: 11-byte printable ASCII `system_name` (`0x20..0x7E`).
  - `0x030..0x037`: BE32 `ip_offset` and `ip_size` (`ip_size > 0`, MSB `< 128`).
  - `0x040..0x047`: BE32 `sp_offset` and `sp_size` (MSB `< 128`).
  - `0x100..0x10F`: embedded Mega Drive header (`"SEGA MEGA DRIVE "` or `"SEGA GENESIS    "`).

## Error Codes

| Code | Meaning |
| --- | --- |
| `0` | Valid Sega CD / Mega-CD boot sector header |
| `1` | Truncated header (`buf_len < 512`) |
| `2` | Bad disc ID (`0x000..0x00F`) |
| `3` | Non-printable byte in `volume_name` (`0x010..0x01A`) |
| `4` | Non-printable byte in `system_name` (`0x020..0x02A`) |
| `5` | Zero `ip_size` or bit-31 MSB overflow on `ip`/`sp` fields |
| `6` | Bad embedded console magic at `0x100..0x10F` |

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  sega_cd_iso_ip_pure_gs_gate.gs sega_cd_iso_ip_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 0755 sega_cd_iso_ip_pure_gs_gate.elf
sha256sum -c SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`<8i` summary at word index `7936..7943`, per-test flags at `7944..7987`).

Expected summary: `total=44, pass=44, fail=0`, `magic_tag=0x53434430` (`1396917296`).
