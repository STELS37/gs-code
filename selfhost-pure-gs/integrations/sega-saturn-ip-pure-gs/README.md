# sega-saturn-ip-pure-gs

Standalone deterministic Pure-GS zero-libc validator for the **Sega Saturn** disc `IP.BIN` 256-byte boot header (`0x00..0xFF`).

## Scope

- Header (`256` bytes):
  - `0x00..0x0F`: exact 16-byte hardware ID `"SEGA SEGASATURN "`.
  - `0x10..0x2F`: maker ID, product number, and version (printable ASCII `0x20..0x7E`).
  - `0x30..0x37`: 8-byte release date (`YYYYMMDD`, ASCII digits `0x30..0x39`).
  - `0x38..0x3F`: 8-byte device info with `"CD-"` prefix.
  - `0x40..0x49`: 10-byte area symbols (`J`, `T`, `U`, `B`, `K`, `A`, `E`, `L`, or space).
  - `0x50..0x5F`: 16-byte peripherals (printable ASCII `0x20..0x7E`).
  - `0x60..0xCF`: 112-byte game title (printable ASCII `0x20..0x7E`).
  - `0xE0..0xE3`: BE32 `ip_size` (`> 0`, MSB `< 128`).
  - `0xF0..0xF3`: BE32 `first_read_addr` (MSB `< 128`).

## Error Codes

| Code | Meaning |
| --- | --- |
| `0` | Valid Sega Saturn `IP.BIN` header |
| `1` | Truncated header (`buf_len < 256`) |
| `2` | Bad hardware ID (expected `"SEGA SEGASATURN "`) |
| `3` | Non-digit byte in release date (`0x30..0x37`) |
| `4` | Missing `"CD-"` prefix in device info (`0x38..0x3A`) |
| `5` | Invalid area symbol (`0x40..0x49`) |
| `6` | Non-printable byte in title or metadata text fields |
| `7` | Zero or bit-31-overflow `ip_size` (`0xE0..0xE3`) |

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  sega_saturn_ip_pure_gs_gate.gs sega_saturn_ip_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 0755 sega_saturn_ip_pure_gs_gate.elf
sha256sum -c SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`<8i` summary at word index `7936..7943`, per-test flags at `7944..7987`).

Expected summary: `total=44, pass=44, fail=0`, `magic_tag=0x53415430` (`1396790320`).
