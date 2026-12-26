# wii-tmd-metadata-pure-gs

Standalone deterministic Pure-GS zero-libc validator for the **Nintendo Wii `.tmd` v0** Title Metadata header (`0x1E4` = `484` bytes) and 36-byte content record table.

## Scope

- Header (`484` bytes):
  - `0x000..0x003`: BE32 `sig_type` in `{0x00010000, 0x00010001, 0x00010002}`.
  - `0x140..0x17F`: 64-byte NUL-terminated printable ASCII `issuer`.
  - `0x180`: `tmd_version == 0`.
  - `0x18C..0x193`: non-zero 8-byte `title_id`.
  - `0x1DC..0x1DD`: BE16 `boot_index < num_contents`.
  - `0x1DE..0x1DF`: BE16 `num_contents` in `1..512`.
- Exact total size check: `buf_len == 484 + num_contents * 36`.
- Flat iterative walk of 36-byte content descriptors (cap `<= 16` verified inline):
  - BE32 `cid`, BE16 `index < num_contents`, BE16 `ctype`, BE64 `size` with high word `== 0`, low word `>= 1`, and MSB `< 128`.

## Error Codes

| Code | Meaning |
| --- | --- |
| `0` | Valid Wii `.tmd` v0 header and content table |
| `1` | Truncated header (`buf_len < 484`) |
| `2` | Bad `sig_type` |
| `3` | Bad `issuer` (empty or non-printable ASCII) |
| `4` | Bad `tmd_version` (`!= 0`) |
| `5` | Zero `title_id` |
| `6` | Invalid `num_contents` (`0` or `> 512`) or `boot_index >= num_contents` |
| `7` | Total size mismatch (`buf_len != 484 + num_contents * 36`) |
| `8` | Invalid content record (`index >= num_contents`, `size_hi != 0`, `size_lo == 0`, or bit-31 overflow) |

## Build & Verify

```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  wii_tmd_metadata_pure_gs_gate.gs wii_tmd_metadata_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
chmod 0755 wii_tmd_metadata_pure_gs_gate.elf
sha256sum -c SHA256SUMS
```

Runtime ABI: stdin `struct.pack("<Q", 8192) + bytes(32768)`, stdout `32768` bytes (`<8i` summary at word index `7936..7943`, per-test flags at `7944..7987`).

Expected summary: `total=44, pass=44, fail=0`, `magic_tag=0x544D4430` (`1414349872`).
