# adf-acorn-adfs-pure-gs

Standalone deterministic Pure-GS zero-libc ELF64 validator for the **Acorn ADFS OldMap** 512-byte free-space map header (sectors 0 and 1) and optional 4-byte directory marker (`"Hugo"` / `"Nick"`).

## Scope

- Header size: `512` bytes (Sector 0 `0x000..0x0FF`, Sector 1 `0x100..0x1FF`).
- Optional directory marker mode (`mode == 1`): requires `buf_len >= 516` and exact ASCII `"Hugo"` or `"Nick"` at offset `512..515`.
- Checks enforced:
  1. Buffer length truncation guard (`buf_len >= 512`, or `>= 516` when `mode == 1`).
  2. ADFS 8-bit carry-folding checksum on Sector 0 (`0x000..0x0FE` vs `0x0FF`).
  3. ADFS 8-bit carry-folding checksum on Sector 1 (`0x100..0x1FE` vs `0x1FF`).
  4. LE24 `total_sectors` (`0x0FC..0x0FE`) bounds: `320 <= total_sectors <= 65536`.
  5. `free_end` (`0x1FE`) bounds and alignment: `free_end <= 0xF6` (`246`) and `free_end % 3 == 0`.
  6. Printable ASCII `disc_name` (`0x0F7..0x0FB` and `0x1F6..0x1FA`, 10 bytes in `32..126`).
  7. `boot_option` (`0x1FD`) bounds: `0..3`.
  8. Mode guard (`mode` in `{0, 1}`).
  9. Directory marker magic (`"Hugo"` or `"Nick"`) when `mode == 1`.

## Error Codes

| Code | Meaning |
| --- | --- |
| `0` | Valid ADFS OldMap header (and directory marker if `mode == 1`) |
| `1` | Truncated buffer (`buf_len < 512`) |
| `2` | Sector 0 checksum mismatch (`0x0FF`) |
| `3` | Sector 1 checksum mismatch (`0x1FF`) |
| `4` | Invalid LE24 `total_sectors` (`< 320` or `> 65536`) |
| `5` | Invalid `free_end` (`> 246` or not divisible by `3`) |
| `6` | Non-printable ASCII byte in `disc_name` |
| `7` | Invalid `boot_option` (`> 3`) |
| `8` | Invalid `mode` or truncated buffer for directory marker (`buf_len < 516`) |
| `9` | Bad directory magic (expected `"Hugo"` or `"Nick"`) |

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  adf_acorn_adfs_pure_gs_gate.gs adf_acorn_adfs_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 0755 adf_acorn_adfs_pure_gs_gate.elf
sha256sum -c SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`<8i` summary at word index `7936..7943`, per-test flags at `7944..7987`).

Expected summary: `total=44, pass=44, fail=0`, `magic_tag=0x41444653` (`1094993491`).
