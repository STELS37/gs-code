# sega-32x-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc validator for the **Sega 32X** 256-byte ROM header (`0x0100..0x01FF`, mapped at `0x00..0xFF`).

## Scope

- Header (`256` bytes):
  - `0x00..0x0F`: exact 16-byte system string `"SEGA 32X        "`.
  - `0x10..0x1F`: 16-byte copyright/release (printable ASCII `0x20..0x7E`).
  - `0x20..0x7F`: 48-byte domestic and overseas titles (printable ASCII `0x20..0x7E`).
  - `0x80..0x8D`: 14-byte product serial (printable ASCII, non-empty / not all spaces).
  - `0x8E..0x8F`: BE16 checksum.
  - `0x90..0x9F`: 16-byte I/O device support flags (printable ASCII `0x20..0x7E`).
  - `0xA0..0xA3`: BE32 `rom_start == 0`.
  - `0xA4..0xA7`: BE32 `rom_end > rom_start` (MSB `< 128`, no bit-31 overflow).
  - `0xF0..0xFF`: 16-byte region code (`J`, `U`, `E`, `A`, `4`, `8`, `F`, or space).

## Error Codes

| Code | Meaning |
| --- | --- |
| `0` | Valid Sega 32X 256-byte ROM header |
| `1` | Truncated header (`buf_len < 256`) |
| `2` | Bad magic (expected `"SEGA 32X        "`) |
| `3` | Non-printable byte in copyright, title, or I/O field |
| `4` | Bad product serial (non-printable or blank) |
| `5` | Invalid `rom_start` (`!= 0`) |
| `6` | Invalid `rom_end` (bit-31 overflow or `<= rom_start`) |
| `7` | Invalid region code character |

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  sega_32x_hdr_pure_gs_gate.gs sega_32x_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 0755 sega_32x_hdr_pure_gs_gate.elf
sha256sum -c SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`<8i` summary at word index `7936..7943`, per-test flags at `7944..7987`).

Expected summary: `total=44, pass=44, fail=0`, `magic_tag=0x33325830` (`858937392`).
