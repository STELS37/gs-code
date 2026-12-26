# apple-macpaint-mac-pure-gs

Standalone deterministic Pure-GS zero-libc validator for **Classic Apple MacPaint (`.mac`/`.pntg`)** 512-byte headers and PackBits scanline streams.

## Scope & Error Codes

Header (`0x00..0x1FF`, 512 bytes, big-endian):
- `0x00..0x03`: BE32 `version` in `{0, 2, 3}`
- `0x04..0x133`: 38 x 8-byte pattern table (304 bytes)
- `0x134..0x1FF`: zeroed reserved padding (204 bytes)

PackBits stream (`0x200..buf_len-1`):
- `n` in `0..127`: copy `n + 1` literal bytes (`pos + 1 + (n + 1) <= buf_len`)
- `n == 128`: no-op (`pos += 1`)
- `n` in `129..255`: repeat next byte `257 - n` times (`pos + 2 <= buf_len`)
- Tracks exact decoded byte count; requires `decoded % 72 == 0` (72 bytes per 576-pixel row).

| Code | Meaning |
| --- | --- |
| `0` | Valid MacPaint header and PackBits stream |
| `1` | Truncated header (`buf_len < 512`) |
| `2` | Invalid BE32 `version` (not `0`, `2`, or `3`) |
| `3` | Non-zero byte in reserved padding (`0x134..0x1FF`) |
| `4` | Truncated PackBits literal run |
| `5` | Truncated PackBits repeat run |
| `6` | PackBits step cap exceeded / unconsumed bytes |
| `7` | Row overrun / misaligned decoded count (`decoded % 72 != 0`) |

## Build & Run

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/apple-macpaint-mac-pure-gs/apple_macpaint_mac_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/apple-macpaint-mac-pure-gs/apple_macpaint_mac_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

Input: `struct.pack("<Q", 8192) + b"\x00" * 32768` under `env -i PATH=""`.
Output summary at `s[0..4]`: `(0x4D414350, 44, 0, 44, 1)` (`"MACP"`).
