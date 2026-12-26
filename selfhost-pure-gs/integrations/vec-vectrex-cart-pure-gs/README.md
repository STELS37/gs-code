# vec-vectrex-cart-pure-gs

Standalone deterministic Pure-GS zero-libc validator for the **GCE Vectrex `.vec`** cartridge header (`"g GCE "`), music pointer, and title entry table.

## Scope

- Cartridge header (`0x00..0x0C`):
  - Exact 6-byte signature `"g GCE "` (`67 20 47 43 45 20`).
  - 4-digit ASCII copyright year (`"1980".."2029"`).
  - Exact `0x80` terminator at `0x0A`.
  - Non-zero BE16 `music_ptr` (`0x0001..0xFFFF`) at `0x0B..0x0C`.
- Flat iterative title table walk (`0x0D..`, up to `128` bytes):
  - Each entry: `height`, `width`, `rel_y`, `rel_x`, printable ASCII string (`0x20..0x7E`), terminated by `0x80`.
  - List terminated by `0x00`.

## Error Codes

| Code | Meaning |
| --- | --- |
| `0` | Valid Vectrex cartridge header and title table |
| `1` | Truncated header (`buf_len < 14`) |
| `2` | Bad magic (expected `"g GCE "`) |
| `3` | Bad year (non-digit or outside `1980..2029`) |
| `4` | Missing `0x80` copyright terminator at `0x0A` |
| `5` | Zero BE16 `music_ptr` at `0x0B..0x0C` |
| `6` | Non-printable / control character in title string |
| `7` | Missing `0x80` terminator for title string |
| `8` | Missing `0x00` title list end byte |

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  vec_vectrex_cart_pure_gs_gate.gs vec_vectrex_cart_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 0755 vec_vectrex_cart_pure_gs_gate.elf
sha256sum -c SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`<8i` summary at word index `7936..7943`, per-test flags at `7944..7987`).

Expected summary: `total=44, pass=44, fail=0`, `magic_tag=0x56454330` (`1447379760`).
